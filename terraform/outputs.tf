output "cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "cluster_name" {
  value = module.eks.cluster_name
}

output "ecr_repository_url" {
  value = aws_ecr_repository.payment_app.repository_url
}

output "configure_kubectl" {
  value = "Run: aws eks update-kubeconfig --region ${var.aws_region} --name ${module.eks.cluster_name}"
}
