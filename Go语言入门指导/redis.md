# Redis 入门指导

## 实验目的

Redis 是一个开源的、基于内存的键值对存储系统，常被用作数据库、缓存和消息中间件。它支持字符串、哈希、列表、集合、有序集合等多种数据结构，能够以极低的延迟处理海量读写请求。本实验旨在让学生掌握 Redis 的核心数据结构与典型应用场景，理解 Java 生态中操作 Redis 的三种主流客户端（Jedis、Lettuce、Redisson）的区别，学会使用 Lua 脚本实现原子性操作，并具备在分布式环境下解决缓存穿透、击穿、雪崩及分布式锁等实际问题的能力。

## 实验要求

- 安装并运行 Redis 服务（本机或 Docker），熟悉 `redis-cli` 常用命令；
- 了解 Redis 的基本概念、五大核心数据结构及其适用场景；
- 学习 Redis 命令，了解 Python（redis-py）；
- 掌握使用 Java（Spring Boot + RedisTemplate）存取数据、配置序列化、使用 Pipeline 等基本操作；
- 理解 Jedis、Lettuce、Redisson 三种客户端的区别与选型；
- 理解 Redis 原生事务（MULTI/EXEC）的缺陷，了解基本的 Lua 脚本实现原子性操作；
- 能够手动实现一个简单分布式锁，并指出其不足，进而使用 Redisson 的 `RLock` 替代；
- 能够设计缓存策略（Cache Aside、过期时间、布隆过滤器）缓解缓存穿透/击穿/雪崩；
- 完成综合实验（如秒杀库存扣减 + 排行榜）并撰写实验报告。

## 实验基础知识

### NoSQL

NoSQL（Not Only SQL）是一类非关系型数据库的总称，它们放弃传统关系数据库的强一致性表和复杂关联查询，换取更高的扩展性、读写性能和数据模型的灵活性。常见类别包括：

- **键值存储**：Redis、Memcached
- **文档存储**：MongoDB
- **列族存储**：Cassandra、HBase
- **图存储**：Neo4j

### 电商难题

随着时代的发展，传统商业逐渐向线上电商转型，面对双十一等高峰期每秒上万次的请求，若将所有数据都放在传统关系型数据库中就会发现有许多无比严重的问题横亘在电商平台的面前：

- **速度慢**：磁盘 I/O 成为瓶颈，热点商品查询需要几十毫秒甚至更久。
- **成本高**：为了抗住并发，不得不做大量读从库、分库分表，架构复杂。
- **功能局限**：实时排行榜、不可重复的限流计数器、分布式锁等需求，关系数据库很难高效表达。

2009 年，Salvatore Sanfilippo（Antirez）在开发一个实时日志分析系统时，传统数据库无法满足对复杂数据结构（如列表、集合）在上述这样高性能操作时的需求。于是他决定自己写一个**内存中的数据结构服务器**（就很……你知道吧）：

- **核心思路**：将所有数据存储在内存中（磁盘仅用于持久化备份），使得读写速度达到微秒级（比磁盘快 1000 倍以上）。
- **数据结构原生支持**：不是简单存储二进制大对象，而是直接提供 List、Set、Sorted Set、Hash 等操作命令，应用层无需反序列化即可原子地操作集合内部元素。
- **单线程事件驱动模型**（处理普通命令时）：避免多线程的锁竞争和上下文切换，保证操作的原子性，简化了内部设计。

:::info TIP

**redis的定位**：当时已有的缓存（如 Memcached）只支持简单的 key‑value，无法直接对列表进行 push/pop，也无法做范围查询。

**redis在企业中的使用**：

<div style="display: flex; justify-content: center;">

| 使用层次               | 典型场景                                                       | 技术栈举例           |
| ---------------------- | -------------------------------------------------------------- | -------------------- |
| **基础缓存**     | 减轻数据库压力，存储 Session、用户信息                         | Spring Cache + Redis |
| **数据结构服务** | 排行榜（ZSet）、消息队列（List/Stream）、<br />社交关系（Set） | RedisTemplate        |
| **原子性控制**   | 分布式锁、限流、计数器                                         | Redisson / Lua 脚本  |
| **混合持久化**   | 缓存加速 + 数据不丢失（RDB + AOF）                             | 云 Redis 服务        |
| **高可用扩展**   | 哨兵模式、集群分片                                             | Redis Cluster, Codis |

</div>

:::

## 实验内容和步骤

### **环境准备**

**你可以选择以下任意一种方式运行 Redis 服务端。推荐使用 Docker** （最干净、跨平台一致）。

- 在虚拟机、wsl2等Linux系统中下载一个Redis客户端

  ```bash
  # 以Ubuntu/Debian为例
  sudo apt update
  sudo apt install redis-server -y
  sudo systemctl start redis-server
  # 设置开机自启（可选）
  sudo systemctl enable redis-server
  ```

:::warning

默认情况下，Redis 只监听 `127.0.0.1`，这会导致 Windows 宿主机上的 Redis 客户端（如 `redis-cli.exe` 或 Java 程序）无法连接。
 **解决方法** ：修改 WSL 2 内 Redis 的配置文件 `/etc/redis/redis.conf`，将 `bind 127.0.0.1` 改为 `bind 0.0.0.0`（允许所有地址）或 `bind 127.0.0.1 172.x.x.x`（WSL 2 的虚拟网卡地址）。

:::danger 安全风险

- **`bind 0.0.0.0` 的暴露风险**允许任意 IP 连接 Redis 时，若未设置强密码或未配置防火墙，可能被外部攻击者扫描端口并进行未授权访问（甚至导致数据泄露或勒索）。**解决**：

  - 设置 `requirepass` 强密码。
  - 使用防火墙（如 `ufw`、云安全组）限制仅允许可信 IP 访问 6379 端口。
  - 生产环境建议不要直接暴露 Redis 到公网，而是通过内网或代理（如 Sentinel、Cluster）访问。
- 当然你也可以尝试使用docker，启动docker desktop，并配置好镜像源（即便是会魔法的同学也可以配置因为速度会快上许多，而版本迭代速度几乎没有差别），重启 Docker 使配置生效。

:::

```json
// 镜像源配置
{
  "registry-mirrors": [
    "https://docker.mirrors.ustc.edu.cn",
    "https://hub-mirror.c.163.com"
  ]
}
```

```powershell
docker run -d --name redis-lab -p 6379:6379 redis:latest
```

- 参数含义：
  - `-d`：后台运行
  - `--name redis-lab`：容器名称
  - `-p 6379:6379`：将宿主机的 6379 端口映射到容器的 6379 端口

:::info TIP

可以设置密码 `requirepass yourpassword`。
修改后重启 Redis：`sudo systemctl restart redis-server`。

```powershell
docker run -d --name redis-lab -p 6379:6379 redis:latest redis-server --requirepass 123321 --appendonly yes
```

:::

- 配置Redis

```bash
sudo vi /etc/redis/redis.conf
```

找到 # requirepass foobared 这一行，取消注释并修改密码：

```conf [redis.conf]
requirepass 123321 
# 这里是本指导书通用密码，若同学们自有打算，注意更改本指导书中后续yaml文件的配置
```

- 启动 Redis（在设置好开机自启动之后）
  - Linux等系统
    ```bash
    # Linux系统初次需要自己启动
    redis-server
    # 打开一个新的命令行窗口
    redis-cli -a 123321
    # 验证
    ping
    > PONG
    ```
  - Docker 启动
    ```powershell
    docker exec -it redis-lab redis-cli -a 123321

    ```

### 五大核心数据结构的使用

#### 学前提要

##### 一、核心概念

在开始敲命令之前，我们先简单了解一下 Redis 的内部是怎么运作的，这对后续理解它的高性能很有帮助。

1. **键值存储 (Key-Value Store)**：

你可以把 Redis 想象成一本巨大的“字典”，里面的每一页都有一个独特的“页码”（Key），用来快速找到对应的“内容”（Value）。Redis 的 Key 是字符串，但 Value 可以是我们接下来要学的 5 种核心数据结构。无论什么数据结构，Redis 都能在 O(1) 的时间复杂度内通过 Hash 表找到，这也是它为什么这么快的原因之一。

2. **存储流程**

- **接收命令**：Redis 服务器通过 Socket 接收到你发送的 `SET user:1 "Alice"` 命令。
- **定位 Key**：Redis 会计算 `user:1` 这个 Key 的哈希值，然后去内部的哈希表里查找，这个哈希表里存的都是指向 Key 和 Value 的指针[reference:3]。
- **读写数据**：找到 Key 对应的位置后，Redis 就会根据命令类型对底层数据结构进行读写操作。比如 `SET` 就是直接存储 `"Alice"`，`INCR` 就是对一个数字类型的 Value 进行原子递增。
  Redis 的命令基本上是统一的，但不同语言的客户端，因为要适配自己的语言习惯，API 会有一些“翻译”。
  在继续之前，我们先统一一下客户端的基本操作模式：
  3.Redis 的另一个核心是“原子性”。在 Redis 中，单个命令（比如 `INCR`、`LPUSH`）的执行是**线程安全**且**不会被中断**的，这能很好地保证数据一致性。

> 对于更复杂的、需要组合多个命令的原子操作，我们会在后面的 **Lua 脚本** 章节详细介绍。

##### 二、 Redis的操作

- redis-py (Python)：方法名与 Redis 原生命令几乎一一对应，例如 `SET key value` → `r.set('key', 'value')`。唯一的例外是 `DEL` 在 Python 中是关键字，对应的方法名为 `delete`。学习成本极低，因此不做赘述。
- Java 客户端：情况稍有不同，我们主要关注两种：
  - Jedis：API 风格贴近原生命令，例如 `jedis.set("key", "value")`。 **注意** ：Jedis 实例本身不是线程安全的，多线程环境下 **必须使用连接池** 。
  - Lettuce + Spring Data Redis：Spring Boot 默认采用 Lettuce（基于 Netty，线程安全），并通过 `RedisTemplate` 提供面向对象的封装，例如 `redisTemplate.opsForValue().set("key", "value")`。这种方式隐藏了底层命令细节，但需要额外配置 **序列化方式** （否则默认用 JDK 序列化，可读性差）。

#### 项目准备

##### 可视化

Redis数据除了命令行可以查看之外，也可以使用可视化页面，这里推荐一个软件[Another Redis Desktop Manager](https://goanother.com/cn/)，当然可视化工具并非必要，你也可以选择自己喜欢的方式。
`<img src="/assets/redis/Another Redis Desktop Manager.png" style="display: block; margin: 0 auto; " />`

##### Java项目配置

在java项目选择中我们可以创建一个maven项目，在pom.xml中配置如下

```xml [pom.xml]
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-redis</artifactId>
</dependency>
<!-- 如果需要连接池，还需要引入 commons-pool2 -->
<dependency>
    <groupId>org.apache.commons</groupId>
    <artifactId>commons-pool2</artifactId>
</dependency>
```

 **Jedis 连接池配置**：

Jedis 实例不是线程安全的，不可以多个线程共用一个 Jedis 实例。JedisPool 是一个线程安全的网络连接池，可以从池中获取 Jedis 实例，使用完后再把 Jedis 实例还回 JedisPool。

```java [JedisDemo.java]
JedisPoolConfig poolConfig = new JedisPoolConfig();
poolConfig.setMaxTotal(10);          // 最大连接数
JedisPool jedisPool = new JedisPool(poolConfig, "localhost", 6379);

try (Jedis jedis = jedisPool.getResource()) {
    jedis.set("key", "value");       // 使用完毕自动归还
} 
```

Spring Boot 2.x 及以上版本默认底层使用**Lettuce**客户端（基于 Netty，线程安全），因此你无需额外引入 Jedis 或 Lettuce 的单独依赖，然后在 `src/main/resources/application.yml`中配置 Redis 连接信息：

```yaml [application.yml]
spring:
  redis: # 注意：Spring Boot 3.x 以后建议放在 spring.data.redis 下
       host: localhost
    port: 6379
    password: 123321
    timeout: 2000ms # 连接超时时间：2秒内连不上则报错。网络波动大时可调大
    lettuce:	# Lettuce 是 Spring Boot 默认的异步高性能客户端配置
      pool:         
        max-active: 8 # 最大连接数：应用同时最多能开 8 个“窗口”去连 Redis
        max-idle: 8 # 最大空闲连接：平时最多留 8 个连接“待命”
        min-idle: 1 # 最小空闲连接：没人用时，留 1 个
```

> **注意** ：如果你使用的是 Docker 且端口映射了 6379，`localhost` 可以正常工作。如果你使用的是 WSL 2 中的 Redis，请将 `host` 改为 WSL 2 的 IP 地址（可通过 `wsl hostname -I` 获取）。

**RedisTemplate 序列化配置**：

Spring Boot 的 RedisTemplate 默认使用 JdkSerializationRedisSerializer，会把对象转成 Java 原生二进制字节流，存进去是一堆不可读的乱码，其他语言或 Redis CLI 无法识别。因此，在存取对象前必须配置 JSON 序列化器：

```java [RedisTemplateConfig.java]
@Bean
public RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory connectionFactory) {
    RedisTemplate<String, Object> template = new RedisTemplate<>();
    template.setConnectionFactory(connectionFactory);
    template.setKeySerializer(new StringRedisSerializer());
    template.setValueSerializer(new Jackson2JsonRedisSerializer<>(Object.class));
    return template;
}
```

**Redis 的命令行操作**：

Redis提供了简单的命令行，可以直接使用，以下是一些redis-cli的基础操作

```powershell
# 查看当前库中所有的key（生产环境慎用，会遍历所有key）
127.0.0.1:6379> KEYS *
1) "user:1001"
2) "page_views"
3) "queue"

# 判断key是否存在（返回1存在，0不存在）
127.0.0.1:6379> EXISTS user:1001
(integer) 1

# 查看key的类型（string/hash/list/set/zset）
127.0.0.1:6379> TYPE page_views
string

# 删除key（支持删除多个）
127.0.0.1:6379> DEL user:1001
(integer) 1

# 设置过期时间（秒）
127.0.0.1:6379> EXPIRE session:abc 3600
(integer) 1

# 查看剩余过期时间（-1表示永不过期，-2表示已过期）
127.0.0.1:6379> TTL session:abc
(integer) 3597
```

#### String

最基础的类型，可以存储文本、数字、JSON 等。最大 512 MB。

**典型场景**：缓存 Session、验证码、分布式计数器（如点赞数）。

<div style="display: flex; justify-content: center;">

| 命令                        | 作用             | 示例                            |
| --------------------------- | ---------------- | ------------------------------- |
| `SET key value`           | 设置键值         | `SET user:1 "Alice"`          |
| `GET key`                 | 获取值           | `GET user:1`                  |
| `DEL key`                 | 删除值           | `DEL user:1`                  |
| `INCR key`                | 原子递增（整数） | `INCR page_views`             |
| `SETEX key seconds value` | 设置值+过期时间  | `SETEX captcha:123 60 "7890"` |

</div>

Jedis 大多数方法名几乎等同于原生命令

```java [JedisDemo.java]
import redis.clients.jedis.Jedis;
import redis.clients.jedis.JedisPool;
import redis.clients.jedis.JedisPoolConfig;

public class JedisDemo {
    public static void main(String[] args) {
        // 1. 配置连接池
        JedisPoolConfig poolConfig = new JedisPoolConfig();
        poolConfig.setMaxTotal(10); // 最大连接数
        // 2. 创建连接池 (host, port, timeout, password)
        JedisPool jedisPool = new JedisPool(poolConfig, "localhost", 6379, 2000, "123321");
      
        try {
            // 3. 从池中获取连接 (try-with-resources 会自动关闭/归还连接)
            try (Jedis jedis = jedisPool.getResource()) {
                // 1. 设置键值对
                jedis.set("user:1", "Alice");
                // 2. 获取值并打印
                String user = jedis.get("user:1");
                System.out.println("用户信息: " + user);
                // 3. 设置验证码过期时间
                jedis.setex("captcha", 60, "7890");
                // 4. 原子递增，返回递增后的长整型值
                Long views = jedis.incr("page_views");
                System.out.println("当前访问量: " + views);
                // 5. 设置带过期时间的验证码（原子操作）
                jedis.setex("captcha:123", 60, "7890");
                // 6. 获取验证码验证
                String captcha = jedis.get("captcha:123");
                System.out.println("验证码: " + captcha);
            }
        } finally {
            // 需要显式销毁连接池，释放所有连接资源
            jedisPool.close();
        }
    }
}

```

在Spring中提供了 `RedisTemplate`类来操作Redis，你需要注入 `RedisTemplate`来进行各种操作，例如设置、获取、删除键值对等。

```java [SpringRedis.java]
@Service
public class SpringRedis extends ServiceImpl<ShopTypeMapper, ShopType> implements IShopTypeService {

    private final RedisTemplate<String, Object> redisTemplate;

    public RedisService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void stringOperation() {
        // 1. 对应 SET key value
        redisTemplate.opsForValue().set("user:1", "Alice");
        // 2. 对应 SETEX key seconds value
        redisTemplate.opsForValue().set("captcha", "7890", 60, TimeUnit.SECONDS);7
        // 3. 对应 INCR key
        Long views = redisTemplate.opsForValue().increment("page_views");
        // 4. 对应 GET key
        String name = redisTemplate.opsForValue().get("user:1");
        // 相比 Jedis，它的优势在于序列化自动化和连接池自动管理
    }
}
```

如果只是为了快速实验，可以使用字段注入：

```java [RedisTest.java]
// 初次
@SpringBootTest
class RedisTest {

    @Autowired
    private RedisTemplate<String, Object> redisTemplate;

    @Test
    void test() {
        YourCode……
    }
}
```

:::info TIP

* **Jedis** 就像 **手动挡** ：你需要自己去连接池“借”一个连接，用完关闭（或者用 `try-with-resources`），代码稍显臃肿。
* **RedisTemplate** 则是 **自动挡** ：Spring 容器已经帮你管理好了连接的生命周期。使用 `@Autowired` 或 `@Resource`注入（注入什么？）。你只需要关注业务逻辑（如 `opsForValue()`），而不需要关心连接是怎么创建和销毁的，这里不再多提如何管理，详细可以查阅springboot官方文档。

:::

但是若你点击运行之后你会发现：哎呀！为什么存入的数据前面有一段乱码呢？

`<img src="/assets/redis/MessyCodeError.png" style="display: block; margin: 0 auto; " />`

原来是 `RedisTemplate` 默认使用 `JdkSerializationRedisSerializer` 来序列化键值对，它会把对象转换成 Java 特有的二进制字节流，这就是为什么在 Redis 可视化工具中看到的是一堆乱码（前面有 `\xac\xed\x00\x05` 等前缀）。而 `Jedis` 只是简单地把字符串直接传给 Redis，没有额外的序列化层，所以看到的是清晰的明文。因此，我们在Spring项目中使用 `StringRedisTemplate` 来避免序列化乱码。

```java [SpringRedis.java]
@Service
public class SpringRedis extends ServiceImpl<ShopTypeMapper, ShopType> implements IShopTypeService {

    private final RedisTemplate<String, Object> redisTemplate;          // [!code --]
    public RedisService(RedisTemplate<String, Object> redisTemplate) {  // [!code --]
        this.redisTemplate = redisTemplate;                             // [!code --]
    }                                                                   // [!code --]
    private final StringRedisTemplate srt;                              // [!code ++]
    
    public void stringOperation() {
        // 1. 对应 SET key value
        srt.opsForValue().set("user:1", "Alice");
        // 2. 对应 SETEX key seconds value
        srt.opsForValue().set("captcha", "7890", 60, TimeUnit.SECONDS);
        // 3. 对应 INCR key
        Long views = srt.opsForValue().increment("page_views");
        // 4. 对应 GET key
        String name = srt.opsForValue().get("user:1");
    }
}
```

:::warning 小提示

之后我们将不再写完整的测试类，只展示最核心的代码片段。

:::

#### Hash

Redis 中的 `hash` 是一个 `string` 类型的 `field`（字段） 和 `value`（值） 的映射表，`hash` 特别适合用于存储对象。
Redis 中每个 `hash` 可以存储 $2^{32} - 1$ 键值对（40多亿）。

**典型场景**：缓存 Session、验证码、分布式计数器（如点赞数）。

<div style="display: flex; justify-content: center;">

| 命令                            | 作用             | redis-cli 示例                 |
| ------------------------------- | ---------------- | ------------------------------ |
| `HSET key field value`        | 设置单个字段     | `HSET user:1001 name "张三"` |
| `HGET key field`              | 获取单个字段     | `HGET user:1001 name`        |
| `HGETALL key`                 | 获取所有字段和值 | `HGETALL user:1001`          |
| `HDEL key field`              | 删除字段         | `HDEL user:1001 name`        |
| `HINCRBY key field increment` | 原子递增整数     | `HINCRBY user:1001 age 1`    |
| `HLEN key`                    | 获取字段数量     | `HLEN user:1001`             |

</div>

Jedis 示例：
```java [Jedis.java]
// 存储对象字段
redisTemplate.opsForHash().put("user:1001", "name", "张三");
redisTemplate.opsForHash().put("user:1001", "age", 18);
// 获取单个字段
String name = (String) redisTemplate.opsForHash().get("user:1001", "name");
// 获取整个对象
Map<Object, Object> user = redisTemplate.opsForHash().entries("user:1001");
// 删除字段
redisTemplate.opsForHash().delete("user:1001", "age");
// 原子递增
redisTemplate.opsForHash().increment("user:1001", "age", 1);
// 获取字段数量
Long size = redisTemplate.opsForHash().size("user:1001");
```

## 实验报告

## 参考文献

1. Spring Data Redis，官方文档入门指南：https://docs.spring.io/spring-data/redis/reference/redis/getting-started.html
2. 菜鸟教程，Redis 教程：https://www.runoob.com/redis/redis-tutorial.html
