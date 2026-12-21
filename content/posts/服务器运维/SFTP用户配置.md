---
title: "SFTP用户配置"
date: 2026-06-29
lastmod: 2026-12-21
draft: false
tags: ["Linux", "网络"]
categories: ["服务器运维"]
author: "lei"
summary: Linux 下配置基于 SSH 的 SFTP 用户、chroot 目录隔离与权限校验
---

# SFTP用户配置

## 简介

SFTP（SSH File Transfer Protocol）是基于 SSH 的加密文件传输协议，属于 SSH 子系统的独立组件，并非 FTP 的加密扩展。

## 注意事项

1. 多用户建议用用户组统一管理，再用 `Match Group` 统一配置；单用户可用 `Match User`，无需额外用户组。
2. `useradd -M` 不创建家目录；用户登录后的根目录由 `ChrootDirectory` 指定，默认目录通过 `-d` 指定为 chroot 内的路径。
3. 开启 Chroot 后用户被限制在指定目录内；不开启则可访问整个文件系统（受系统权限限制），没有目录隔离。
4. Chroot 权限要求：**chroot 目录及其所有上级目录必须属主为 root，且组和其他用户不可写**；用户需要写入时，必须在 chroot 内再建子目录并交给用户。
5. 多用户共享同一 chroot 根时，根目录 `755` 会暴露其他用户的目录名（子目录 `700` 仅阻止进入）；如需隐藏目录名，可将根目录设为 `711`，或为每个用户单独配置 chroot 目录。

## 用户配置

1. 新建用户组

   ```bash
   groupadd sftpgroup
   ```

2. 新建用户并设置密码

   ```bash
   # -M 不创建家目录；-d /BK102 指定 chroot 内的默认目录
   # -G sftpgroup 加入 sftp 用户组；-s 禁止 shell 登录（nologin 路径以 which nologin 为准）
   useradd -M -d /BK102 -G sftpgroup -s /usr/sbin/nologin BK102

   # 设置密码
   passwd BK102
   ```

3. 创建 chroot 目录，以及用户可操作的上传目录

   ```bash
   # 创建 chroot 目录，并设置属主属组（chroot 目录权限校验如此）
   mkdir -p /srv/sftpDir
   chown root:root /srv/sftpDir
   chmod 755 /srv/sftpDir

   # 创建用户上传目录
   mkdir -p /srv/sftpDir/BK102
   chown BK102:sftpgroup /srv/sftpDir/BK102
   chmod 700 /srv/sftpDir/BK102

   # 检查 chroot 目录及各级上级目录是否均满足 root 属主且不可被其他用户写入
   namei -l /srv/sftpDir/BK102
   ```

## SSH 配置

编辑 `/etc/ssh/sshd_config`，在文件末尾添加以下配置。`Match Group` 与 `Match User` 二选一：

- 按用户组配置（多用户推荐；该组所有用户都会被 chroot，不要将普通 SSH 用户加入该组）

  ```ini
  Match Group sftpgroup
  	# 禁止 X11 转发
  	X11Forwarding no
  	# 禁止 TCP 转发
  	AllowTcpForwarding no
  	# 禁止分配 TTY
  	PermitTTY no
  	# 强制使用内部 SFTP 服务
  	ForceCommand internal-sftp
  	# 将用户根目录限制为指定目录
  	ChrootDirectory /srv/sftpDir
  ```

- 按用户配置（单用户）

  ```ini
  Match User BK102
  	# 禁止 X11 转发
  	X11Forwarding no
  	# 禁止 TCP 转发
  	AllowTcpForwarding no
  	# 禁止分配 TTY
  	PermitTTY no
  	# 强制使用内部 SFTP 服务
  	ForceCommand internal-sftp
  	# 将用户根目录限制为指定目录
  	ChrootDirectory /srv/sftpDir
  ```

> `Match` 块内的配置会一直生效，直到下一个 `Match` 或文件结束，因此 `Match` 块必须放在 `sshd_config` 文件末尾。

校验配置并重载 sshd：

```bash
sshd -t
systemctl reload sshd   # Debian/Ubuntu 服务名可能为 ssh
```

## 测试

```bash
# 默认端口 22 可省略 -P；非默认端口使用大写 -P
sftp -P 22 BK102@ip

# 连接后验证：pwd 应显示 /BK102，put 应能写入成功
pwd
ls
put test.txt

# 应登录失败（用户无 shell 权限）
ssh BK102@ip
```

## 排错

- 登录失败先看日志：RHEL/CentOS 查看 `/var/log/secure`，Debian/Ubuntu 查看 `/var/log/auth.log`，或使用 `journalctl -u sshd`（Ubuntu 可能为 `-u ssh`）。
- 报 `Permission denied` 或连接被关闭：优先检查 chroot 目录及各级上级目录是否属主为 root 且组/其他用户无写权限，以及 `sshd -t` 是否通过。
- 系统开启 SELinux 时，若目录权限正确仍失败，检查 `/var/log/audit/audit.log` 并修正目录安全上下文（如 `restorecon -Rv /srv/sftpDir`）。
