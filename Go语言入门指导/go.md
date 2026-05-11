# 面向 Java 开发者的 Go 入门指导 <Badge type="tip" text="待修改" />

对于习惯了 Java 的同学来说，[Go](https://go.dev/dl/ "官方下载网站") 可能会让你感到简约甚至是“简陋”。不过这也使它成为云原生时代的“高性能通用语言”，提供了微服务的基础设施：

- [容器引擎(docker)](https://www.docker.com/ "官方网站")
- [容器编排(kubernetes)](https://kubernetes.io/zh-cn/ "文档，简称k8s")
- [监控系统(Prometheus)](https://prometheus.ac.cn/docs/prometheus/latest/getting_started/ "官方网站")

  ………

  <img src="/assets/go/GO_eco.svg" style="display: block; margin: 0 auto; " />



对于不同的平台可以使用不同的方法命令行安装（以Windows和Linux为例）：

**Windows**

```powershell
# 下载并解压 (以 1.21.3 为例，解压到 C:\Go)
Invoke-WebRequest -Uri https://go.dev/dl/go1.21.3.windows-amd64.zip -OutFile go.zip
Expand-Archive go.zip -DestinationPath C:\ -Force

# 配置环境变量 (需管理员权限)
[Environment]::SetEnvironmentVariable("GOROOT", "C:\go", "Machine")
[Environment]::SetEnvironmentVariable("GOPATH", "$HOME\go", "Machine")

# 将路径追加到 PATH
$oldPath = [Environment]::GetEnvironmentVariable("Path", "Machine")
$newPath = "$oldPath;%GOROOT%\bin;%GOPATH%\bin"
[Environment]::SetEnvironmentVariable("Path", $newPath, "Machine")

# 验证安装 (重新打开窗口)
go version
# 将输入：go version go1.21.3 windows/amd64
```

**Linux**

```bash
# 下载并解压到 $HOME/go
wget https://golang.google.cn/dl/go1.21.1.linux-amd64.tar.gz
mkdir -p ~/go && tar -C ~/go --strip-components=1 -xzf go1.21.1.linux-amd64.tar.gz

# 写入环境变量到 .bashrc (自动去重)
cat << 'EOF' >> ~/.bashrc
# Go Environment
export GOROOT=$HOME/go
export GOPATH=$HOME/gopath
export PATH=$PATH:$GOROOT/bin:$GOPATH/bin
EOF

# 立即生效并验证
source ~/.bashrc
go version
```

## 为什么 Google 要造 Go？

> **C++的问题**：C++的项目编译过程十分漫长，在等待时间中三位工程师在头脑风暴中构想了一个简洁、小巧、编译快速，同时拥有不俗性能的编程语言。

- **出身名门**：由 [Rob Pike](https://github.com/robpike "UTF-8 设计者") 和 [Ken Thompson](https://github.com/ken "Unix 之父") 以及[Robert Griesemer](https://github.com/griesemer "JS V8 引擎研发者")  等人在 Google 实验室开发，最终在 2009 年 11 月 10 日，谷歌公司正式将 Go 语言以 [BSD-3-Clause](https://opensource.org/license/bsd-3-clause "Go 官方 LICENSE") 开源协议发布，并推出了第一个先行版本，并组建了正式的开发团队。
- **Go 之禅**：
  - **Less is More**：故意舍弃了继承、构造函数、泛型（1.18 以前）和异常处理。
  - **组合优于继承**(Composition over Inheritance) ：通过结构体内嵌实现代码复用。
  - **隐式接口**：只要你长得像鸭子，你就是鸭子。
  - **并发优先**：

## Go 是面向过程还是面向对象？

> Go 既不是传统的面向对象语言，也不仅仅是面向过程语言，而是一种**支持面向对象思想但不提供传统 OOP 机制的语言**。

<div style="display: flex; justify-content: center;">

| 特性 | Java | Go |
| :--: | :--: | :--: |
| 类 (class) | ✔️ | ❌ |
| 继承 (extends) | ✔️ | ❌ |
| 接口 (interface) | ✔️ | ✔️ |
| 多态 | ✔️ | ✔️ |
| 封装 | ✔️ | ✔️ |
| 构造函数 | ✔️ | ❌ |

</div>

Go 通过以下方式实现“类”的能力：

1. 用 struct + method 替代 class （组合优于继承思想）

**Go**

```go
type User struct {
    Name string
    Age  int
}

func (u User) SayHello() {
    fmt.Println("Hello,", u.Name)
}
```

**Java**

```java
class User {
    String name;
    int age;

    void sayHello() {
        System.out.println("Hello," + name);
    }
}
```

2. 隐式接口(Duck Typing)

:::info
如果它像鸭子，走路像鸭子，叫声像鸭子，那它就是鸭子
:::

**Go**

```go
type Duck interface {
    Speak()
}

type Dog struct{}

func (d Dog) Speak() {}
```

**Java**

```java
interface Duck {
    void speak();
}

class Dog implements Duck {
    public void speak() {}
}
```


## 基础语法对照 (从 JVM 到 Runtime)

### 基本类型

**Go**

```go
int		// 0  大小：32位 或 64位（取决系统）
int8 int16 int32 int64

uint
uint8 uint16 uint32 uint64

float32 float64

bool   	// false

string	// "" 不可变
```

**Java**

```java
int		// 0 永远 32 位
long
float		// 0.0
double
boolean	// null
String
```

:::info
- 不鼓励使用 null，减少运行时错误
- 没有未初始化变量
- 结构体需要递归初始化所有成员，但在java则必须new出来
- 虽然没有 null 但有类似的概念：
	- 在 pointer(指针)、slice(切片)、map(哈希表)、channel(通道)、interface(接口) 中默认为 nil
```go
var m map[string]int
fmt.Println(m == nil) // true
```
这能减少很多 [NullPointerException(NPE)](https://zhuanlan.zhihu.com/p/680177020 "空指针异常")  （这与Go的错误处理方式有关）

:::


### 变量与类型推断

Go 使用 `:=` 进行短变量声明，类型声明后置。

**Go**

```go
name := "BD"          // 自动推断
var age int = 20        // 显式声明，类型后置
const Pi = 3.14
```

**Java**

```java
String name = "BD";
int age = 20;
final double PI = 3.14;
```

:::info
1. 在Go中 := 只能在函数内部使用
2. Go的类型后置
3. Go 不允许隐式类型转换（避免隐式精度丢失、隐式类型错误）

**Go**

```go
var a int = 10
var b int64 = int64(a)	//必须显式转换
```

**Java**

```java
int a = 10;
long b = a;
```

:::

### 指针
我们 Java 开发者其实一直在用指针，只是 JVM 帮你管理了，
```java
User user = new User();
//本质上是：
user -> 对象地址 //只是 Java 不允许你直接操作指针。
```
Go 允许显式使用指针：
```go
func change(a *int) {
    *a = 10
}

// 调用

x := 5
change(&x)

```
这更接近：C语言或C++，但Go不允许指针运算，不允许随意内存访问（除非使用 unsafe 包）
因此Go 指针：安全、高效、可控

### 异常处理：`try-catch` VS `if-err`
Go 认为错误是值，而不是必须被抛出的异常。

**Go**

```go
f, err := os.Open("test.txt")
if err != nil {
    // 显式处理错误，没有 try-catch
    log.Fatal(err)
}
defer f.Close() // 相当于 finally
```

**Java**

```java
try (FileInputStream f = new FileInputStream("test.txt")) {
    // 逻辑代码
} catch (IOException e) {
    e.printStackTrace();
}
```
## 参考
