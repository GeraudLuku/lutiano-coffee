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

# Develop MySQL database on the Always Free tier (one per tenancy, 50 GB, 1-day backups).
resource "oci_mysql_mysql_db_system" "develop" {
  compartment_id      = var.compartment_ocid
  display_name        = "lutiano-develop-mysql"
  description         = "Develop database. Migration from MariaDB is pending."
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