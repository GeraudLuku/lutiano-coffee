data "oci_objectstorage_namespace" "ns" {
  compartment_id = var.compartment_ocid
}

locals {
  storage_buckets = toset([
    "lutiano-develop-products",
    "lutiano-develop-seller-documents",
    "lutiano-production-products",
    "lutiano-production-seller-documents",
  ])
}

# Admin password for the develop MySQL database. Read it with `terraform output -raw`.
resource "random_password" "mysql_admin" {
  length           = 32
  special          = true
  override_special = "!#%*+-=_"
}

resource "random_password" "app" {
  for_each         = toset(["develop", "production"])
  length           = 32
  special          = true
  override_special = "!#%*+-=_"
}

resource "oci_objectstorage_bucket" "files" {
  for_each = local.storage_buckets

  compartment_id = var.compartment_ocid
  namespace      = data.oci_objectstorage_namespace.ns.namespace
  name           = each.key
  access_type    = "NoPublicAccess"
  storage_tier   = "Standard"

  lifecycle {
    prevent_destroy = true
  }
}

# MySQL database on the Always Free tier (one per tenancy, 50 GB, 1-day backups).
resource "oci_mysql_mysql_db_system" "shared" {
  compartment_id      = var.compartment_ocid
  display_name        = "lutiano-shared-mysql"
  description         = "Shared MySQL server for develop and production. Databases lutiano_develop and lutiano_production."
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[var.availability_domain_index].name
  subnet_id           = oci_core_subnet.private.id
  shape_name          = "MySQL.Free"
  hostname_label      = "lutiano-develop-mysql"
  admin_username      = "lutiano_admin"
  admin_password      = random_password.mysql_admin.result

  lifecycle {
    prevent_destroy = true
  }
}

resource "mysql_database" "app" {
  for_each              = toset(["develop", "production"])
  name                  = "lutiano_${each.key}"
  default_character_set = "utf8mb4"
  default_collation     = "utf8mb4_unicode_ci"

  depends_on = [oci_mysql_mysql_db_system.shared]

  lifecycle {
    prevent_destroy = true
  }
}

resource "mysql_user" "app" {
  for_each           = random_password.app
  user               = "lutiano_${each.key}"
  host               = "%"
  plaintext_password = each.value.result
}

resource "mysql_grant" "app" {
  for_each   = random_password.app
  user       = mysql_user.app[each.key].user
  host       = mysql_user.app[each.key].host
  database   = mysql_database.app[each.key].name
  privileges = ["ALL PRIVILEGES"]
}

resource "oci_vault_secret" "mysql_app" {
  for_each       = random_password.app
  compartment_id = var.compartment_ocid
  vault_id       = oci_kms_vault.env[each.key].id
  key_id         = oci_kms_key.env[each.key].id
  secret_name    = "mysql-${each.key}-app-password"

  secret_content {
    content_type = "BASE64"
    content      = base64encode(each.value.result)
  }
}