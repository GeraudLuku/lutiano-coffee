output "load_balancer_public_ip" {
  value = oci_core_public_ip.nlb.ip_address
}

output "bastion_id" {
  value = oci_bastion_bastion.main.id
}

output "vm_private_ips" {
  value = { for name, vm in oci_core_instance.vm : name => vm.private_ip }
}

output "storage_endpoint" {
  value = "https://${data.oci_objectstorage_namespace.ns.namespace}.compat.objectstorage.${var.region}.oraclecloud.com"
}

output "storage_buckets" {
  value = sort(keys(oci_objectstorage_bucket.files))
}

output "mysql_endpoint" {
  value = oci_mysql_mysql_db_system.shared.ip_address
}

output "mysql_port" {
  value = oci_mysql_mysql_db_system.shared.port
}

output "mysql_admin_username" {
  value = oci_mysql_mysql_db_system.shared.admin_username
}

output "mysql_admin_password" {
  value     = random_password.mysql_admin.result
  sensitive = true
}

# Passwords per environment; sensitive, so apply won't print them
output "mysql_app_passwords" {
  value = {
    for env, pw in random_password.app : env => pw.result
  }
  sensitive = true
}