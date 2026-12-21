---
title: "Oracle 锁表排查"
date: 2026-12-21
lastmod: 2026-12-21 12:12:12
draft: false
tags: ["SQL"]
categories: ["数据库"]
author: "lei"
summary: Oracle 锁表查询、持锁会话与 OS 进程定位、Undo 占用查看及杀会话
---

# Oracle 锁表排查

> 以下动态视图需要 DBA 权限；Schema 名在 Oracle 中通常为大写。

## 定位锁表及持锁会话

查询指定 Schema 下被锁定的表及持锁会话：

```sql
SELECT
    o.owner AS schema_name,        -- 模式名（表所属用户/Schema）
    o.object_name AS locked_table, -- 被锁的表名
    s.sid,                         -- 会话 ID
    s.serial#,                     -- 会话序列号，与 SID 联合唯一标识会话
    s.username,                    -- 数据库用户名
    s.machine,                     -- 客户端机器名
    s.program,                     -- 客户端程序（JDBC、SQL*Plus 等）
    l.locked_mode                  -- 锁模式
FROM v$locked_object l
JOIN dba_objects o ON l.object_id = o.object_id
JOIN v$session s ON l.session_id = s.sid
WHERE o.owner = '你的模式名';
```

查询全库锁表信息：

```sql
SELECT t2.username, t2.sid, t2.serial#, t3.object_name, t2.osuser, t2.machine,
       t2.program, t2.logon_time, t2.command, t2.lockwait, t2.saddr,
       t2.paddr, t2.taddr, t2.sql_address, t1.locked_mode
FROM v$locked_object t1, v$session t2, dba_objects t3
WHERE t1.session_id = t2.sid
  AND t1.object_id = t3.object_id
ORDER BY t2.logon_time;
```

简化版（含 OS 用户名、对象所属 Schema）：

```sql
SELECT a.os_user_name, c.owner, c.object_name, b.sid, b.serial#, b.logon_time
FROM v$locked_object a, v$session b, dba_objects c
WHERE a.session_id = b.sid
  AND a.object_id = c.object_id
ORDER BY b.logon_time;
```

锁模式 `locked_mode`：

| 值 | 含义 |
| --- | --- |
| 0 | None |
| 1 | Null |
| 2 | Row-S（行共享） |
| 3 | Row-X（行排他） |
| 4 | Share（共享） |
| 5 | S/Row-X（共享行排他） |
| 6 | Exclusive（排他） |

## 查看会话状态与 OS 进程号

```sql
SELECT
    s.sid,           -- 会话 ID
    s.serial#,       -- 会话序列号
    s.status,        -- ACTIVE=活跃，INACTIVE=空闲，KILLED=已杀
    s.username,      -- 数据库用户名
    s.osuser,        -- 操作系统用户名
    s.machine,       -- 客户端机器名
    s.last_call_et,  -- 上次调用持续的秒数
    p.spid           -- 操作系统进程号
FROM v$session s, v$process p
WHERE s.paddr = p.addr
  AND s.sid = 5156
  AND s.serial# = 11316;
```

## 查看会话事务的 Undo 占用

```sql
SELECT
    t.used_ublk AS used_blocks,   -- 已使用的 Undo 数据块数
    t.used_urec AS used_records   -- 已使用的 Undo 记录数
FROM v$transaction t, v$session s
WHERE s.taddr = t.addr
  AND s.sid = 5156;
```

## 模拟锁表

```sql
SELECT * FROM COSTINFO c FOR UPDATE;
```

在会话中执行且不提交，即可持有行锁，用于复现锁表场景。

## 杀掉会话

```sql
ALTER SYSTEM KILL SESSION '2844,28686' IMMEDIATE;  -- 'sid,serial#'
```

- 执行后会话状态先变为 `KILLED`，事务回滚和锁释放需要时间。
- 若长时间未释放，用上面查到的 `SPID` 在操作系统层面终止进程（Linux：`kill -9 <spid>`；Windows：`orakill <ORACLE_SID> <spid>`）。
