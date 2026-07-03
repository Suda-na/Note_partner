#!/bin/bash

# User Service 端点测试脚本
# 使用方法: bash test-user-service.sh

BASE_URL="http://localhost:8081"
API_PREFIX="/api/v1/users"

echo "=== User Service 端点测试 ==="
echo "基础URL: $BASE_URL"
echo ""

# 1. 测试获取所有用户列表
echo "1. 测试获取所有用户列表"
curl -s -X GET "$BASE_URL$API_PREFIX" \
  -H "Content-Type: application/json" | jq .
echo ""

# 2. 测试根据ID获取用户信息
echo "2. 测试根据ID获取用户信息 (ID=1)"
curl -s -X GET "$BASE_URL$API_PREFIX/1" \
  -H "Content-Type: application/json" | jq .
echo ""

# 3. 测试根据邮箱获取用户信息
echo "3. 测试根据邮箱获取用户信息 (email=test@example.com)"
curl -s -X GET "$BASE_URL$API_PREFIX/email/test@example.com" \
  -H "Content-Type: application/json" | jq .
echo ""

# 4. 测试检查用户是否存在
echo "4. 测试检查用户是否存在 (email=test@example.com)"
curl -s -X GET "$BASE_URL$API_PREFIX/exist/test@example.com" \
  -H "Content-Type: application/json" | jq .
echo ""

# 5. 测试批量获取用户信息（按ID）
echo "5. 测试批量获取用户信息（按ID）"
curl -s -X GET "$BASE_URL$API_PREFIX/batch?ids=1,2,3" \
  -H "Content-Type: application/json" | jq .
echo ""

# 6. 测试批量获取用户信息（按邮箱）
echo "6. 测试批量获取用户信息（按邮箱）"
curl -s -X GET "$BASE_URL$API_PREFIX/batch/email?emails=test1@example.com,test2@example.com" \
  -H "Content-Type: application/json" | jq .
echo ""

# 7. 测试获取当前用户信息（需要X-User-Id头）
echo "7. 测试获取当前用户信息 (X-User-Id=1)"
curl -s -X GET "$BASE_URL$API_PREFIX/me" \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 1" \
  -H "X-User-Role: 3" | jq .
echo ""

# 8. 测试修改个人资料（需要X-User-Id头）
echo "8. 测试修改个人资料"
curl -s -X PUT "$BASE_URL$API_PREFIX/me" \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 1" \
  -H "X-User-Role: 3" \
  -d '{
    "fullName": "测试用户",
    "phone": "13800138000"
  }' | jq .
echo ""

# 9. 测试修改密码（需要X-User-Id头）
echo "9. 测试修改密码"
curl -s -X PUT "$BASE_URL$API_PREFIX/me/password" \
  -H "Content-Type: application/json" \
  -H "X-User-Id: 1" \
  -H "X-User-Role: 3" \
  -d '{
    "oldPassword": "oldPassword123",
    "newPassword": "newPassword123"
  }' | jq .
echo ""

echo "=== 测试完成 ==="