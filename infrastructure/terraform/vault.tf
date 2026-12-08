locals {
  vault_envs = toset(["develop", "production"])
}

# One vault per environment
resource "oci_kms_vault" "env" {
  for_each       = local.vault_envs
  compartment_id = var.compartment_ocid
  display_name   = "lutiano-${each.key}"
  vault_type     = "DEFAULT"

  lifecycle {
    prevent_destroy = true
  }
}

# The master key that encrypts the secrets in each vault
resource "oci_kms_key" "env" {
  for_each            = local.vault_envs
  compartment_id      = var.compartment_ocid
  display_name        = "lutiano-${each.key}-master"
  management_endpoint = oci_kms_vault.env[each.key].management_endpoint
  protection_mode     = "SOFTWARE"

  key_shape {
    algorithm = "AES"
    length    = 32
  }

  lifecycle {
    prevent_destroy = true
  }
}

# Every instance in this compartment (the k3s VMs) counts as a member
resource "oci_identity_dynamic_group" "k3s_nodes" {
  compartment_id = var.tenancy_ocid
  name           = "lutiano-k3s-nodes"
  description    = "The k3s VMs. They read secret values for External Secrets Operator."
  matching_rule  = "ALL {instance.compartment.id = '${var.compartment_ocid}'}"
}

# Lets the k3s VMs read secret values in this compartment
resource "oci_identity_policy" "k3s_nodes_read_secrets" {
  compartment_id = var.compartment_ocid
  name           = "lutiano-k3s-nodes-read-secrets"
  description    = "Lets External Secrets Operator on the k3s VMs read secret values."
  statements = [
    "Allow dynamic-group lutiano-k3s-nodes to read secret-bundles in compartment id ${var.compartment_ocid}",
  ]
}

output "vault_ids" {
  value = { for env, v in oci_kms_vault.env : env => v.id }
}