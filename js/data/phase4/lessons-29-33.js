(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 29 ───────────────────────── */
    29: {
      time: '110 phút', level: 'Trung cấp',
      goals: [
        'Hiểu Inversion of Control và Dependency Injection mà Spring thực hiện',
        'Khai báo bean bằng @Component/@Service/@Repository và @Configuration + @Bean',
        'Chọn kiểu tiêm phụ thuộc đúng (constructor), xử lý khi có nhiều bean cùng kiểu',
        'Nắm vòng đời bean và các scope; tránh các bẫy singleton và prototype',
        'Dùng profile, điều kiện và sự kiện ứng dụng ở mức cơ bản',
      ],
      blocks: [
        h('1. IoC và DI: Spring làm gì cho bạn?'),
        p('Ở bài 23 bạn đã thấy nguyên tắc <strong>Dependency Inversion</strong>: class nhận phụ thuộc qua constructor thay vì tự <code>new</code>. Khi ứng dụng có hàng trăm class, ai sẽ tạo và nối chúng lại? Đó là việc của <strong>container IoC</strong> (<code>ApplicationContext</code>) của Spring: nó đọc cấu hình, <strong>tạo các object (gọi là bean)</strong>, nối phụ thuộc và quản lý vòng đời của chúng.'),
        code(J`
Không có Spring:                          Có Spring:
  var repo = new JdbcItemRepository(ds);    @Service
  var mail = new SmtpNotifier(cfg);         class LoanService {
  var svc  = new LoanService(repo, mail);     LoanService(ItemRepository repo, Notifier mail) { … }
  // bạn tự nối mọi thứ, ở mọi nơi         }
                                            // Spring tự tìm ItemRepository và Notifier phù hợp rồi tiêm vào
`, { lang: 'text' }),
        ul([
          '<strong>Bean</strong>: object do container tạo và quản lý. Không phải object nào cũng là bean: chỉ những thứ bạn khai báo.',
          '<strong>Inversion of Control</strong>: quyền kiểm soát việc tạo và nối object được đảo từ code của bạn sang framework.',
          '<strong>Lợi ích:</strong> code chỉ phụ thuộc interface, dễ thay thế (bản thật ↔ bản giả khi test), cấu hình tập trung, và có thể thêm hành vi qua proxy (<code>@Transactional</code>, bài 22).',
        ]),

        h('2. Khai báo bean'),
        h3('Cách 1: stereotype annotation + component scan'),
        code(J`
@Service                                   // logic nghiệp vụ
public class LoanService { … }

@Repository                                // truy cập dữ liệu (còn dịch exception của DB)
public class JdbcItemRepository implements ItemRepository { … }

@Component                                 // thành phần chung
public class SmtpNotifier implements Notifier { … }

@RestController                            // lớp web (bài 33)
class LoanController { … }
`),
        p('<code>@Service</code>, <code>@Repository</code>, <code>@Controller</code> đều là <code>@Component</code> kèm ý nghĩa tầng. Spring quét các class này trong package của class <code>@SpringBootApplication</code> và <strong>các package con</strong>. Tên bean mặc định là tên class viết thường chữ đầu (<code>loanService</code>).'),
        h3('Cách 2: @Configuration + @Bean — cho class bạn không sở hữu'),
        code(J`
@Configuration
public class AppConfig {

    @Bean
    Clock clock() {                         // tiêm Clock như bài 23, test thay bằng Clock.fixed
        return Clock.systemUTC();
    }

    @Bean
    HttpClient httpClient() {               // class của JDK: không thể gắn @Component lên nó
        return HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
    }
}
`),
        note('Dùng <code>@Component</code> khi class do bạn viết. Dùng <code>@Bean</code> khi bạn cần tự tạo object (thư viện bên thứ ba, cần logic khởi tạo). Spring Framework 7 còn có <code>BeanRegistrar</code> để đăng ký bean theo cách lập trình, chủ yếu cho tác giả thư viện và các trường hợp nâng cao.'),

        h('3. Các kiểu tiêm phụ thuộc'),
        code(J`
// 1) Constructor injection — KHUYẾN NGHỊ
@Service
public class LoanService {
    private final ItemRepository items;
    private final Notifier notifier;

    public LoanService(ItemRepository items, Notifier notifier) {   // một constructor: không cần @Autowired
        this.items = items;
        this.notifier = notifier;
    }
}

// 2) Field injection — TRÁNH
@Service
class BadService {
    @Autowired private ItemRepository items;     // không final, không tạo được nếu thiếu Spring, phụ thuộc bị giấu
}

// 3) Setter injection — chỉ cho phụ thuộc tuỳ chọn
`),
        table(['', 'Constructor', 'Field'], [
          ['Bất biến (<code>final</code>)', 'Có', 'Không'],
          ['Tạo trong unit test không cần Spring', 'Có: <code>new LoanService(repoMock, notifier)</code>', 'Không (phải dùng reflection)'],
          ['Phụ thuộc rõ ràng', 'Hiện ngay ở chữ ký', 'Ẩn trong thân class'],
          ['Cảnh báo "quá nhiều phụ thuộc"', 'Constructor dài → class làm nhiều việc (vi phạm SRP)', 'Không thấy được'],
        ]),

        h('4. Nhiều bean cùng kiểu'),
        code(J`
public interface Notifier { void send(String to, String message); }

@Component @Primary                          // mặc định khi không chỉ định gì
class EmailNotifier implements Notifier { … }

@Component
class SmsNotifier implements Notifier { … }

@Service
class AlertService {
    private final Notifier primary;
    private final Notifier sms;
    private final List<Notifier> all;                 // tiêm TẤT CẢ bean kiểu Notifier
    private final Map<String, Notifier> byName;       // key là tên bean: emailNotifier, smsNotifier

    AlertService(Notifier primary,
                 @Qualifier("smsNotifier") Notifier sms,
                 List<Notifier> all,
                 Map<String, Notifier> byName) { … }
}
`),
        warn('Nếu có hai bean cùng kiểu mà không có <code>@Primary</code>/<code>@Qualifier</code>, ứng dụng không khởi động được và báo <code>NoUniqueBeanDefinitionException</code>. Ngược lại, không tìm thấy bean nào sẽ báo <code>NoSuchBeanDefinitionException</code>: kiểm tra annotation và package quét.'),

        h('5. Scope của bean'),
        table(['Scope', 'Số instance', 'Dùng khi'], [
          ['<code>singleton</code> (mặc định)', 'Một cho cả ứng dụng', 'Hầu hết mọi thứ: service, repository, controller'],
          ['<code>prototype</code>', 'Mới mỗi lần được yêu cầu', 'Object có trạng thái, hiếm khi cần'],
          ['<code>request</code>', 'Một cho mỗi HTTP request', 'Dữ liệu gắn với request (<code>@RequestScope</code>)'],
          ['<code>session</code>', 'Một cho mỗi HTTP session', 'Ứng dụng web có session (<code>@SessionScope</code>)'],
        ]),
        warn('<strong>Singleton bị nhiều luồng dùng chung.</strong> Bean singleton của bạn phải <em>phi trạng thái</em> (stateless) hoặc an toàn đa luồng (bài 18). Đừng lưu dữ liệu của một request vào field của <code>@Service</code>: người dùng này sẽ thấy dữ liệu của người dùng kia. Dữ liệu theo request nằm ở biến cục bộ, tham số, hoặc bean scope <code>request</code>.'),
        code(J`
// Bẫy: tiêm prototype vào singleton — chỉ được tạo MỘT lần lúc khởi động
@Service
class ReportService {
    private final ObjectProvider<ReportBuilder> builders;     // lấy bản mới mỗi lần cần
    ReportService(ObjectProvider<ReportBuilder> builders) { this.builders = builders; }

    Report build() { return builders.getObject().build(); }
}
`),

        h('6. Vòng đời của bean'),
        code(J`
1. Tạo instance (gọi constructor, tiêm phụ thuộc)
2. Các BeanPostProcessor chạy (trước)
3. @PostConstruct / InitializingBean.afterPropertiesSet()      ← khởi tạo sau khi đã tiêm xong
4. BeanPostProcessor chạy (sau)  → ở bước này Spring có thể bọc bean bằng PROXY
5. Bean sẵn sàng sử dụng
   …
6. Ứng dụng tắt: @PreDestroy / DisposableBean.destroy()           ← dọn dẹp
`, { lang: 'text' }),
        code(J`
@Component
class CacheWarmer {
    private final ItemRepository items;
    private Map<String, Item> cache;

    CacheWarmer(ItemRepository items) { this.items = items; }

    @PostConstruct                               // jakarta.annotation.PostConstruct
    void load() { cache = items.findAll().stream().collect(toMap(Item::id, identity())); }

    @PreDestroy
    void clear() { cache.clear(); }
}
`),
        tip('Không làm việc nặng hoặc phụ thuộc kết nối bên ngoài trong constructor/<code>@PostConstruct</code>: nó làm chậm hoặc làm hỏng việc khởi động. Với tác vụ sau khi ứng dụng sẵn sàng, dùng <code>ApplicationRunner</code> hoặc <code>@EventListener(ApplicationReadyEvent.class)</code>.'),

        h('7. Profile, điều kiện và sự kiện'),
        code(J`
@Configuration
class NotifierConfig {

    @Bean @Profile("dev")                                  // chỉ khi profile "dev" đang bật
    Notifier consoleNotifier() { return (to, msg) -> System.out.println(to + ": " + msg); }

    @Bean @Profile("!dev")
    Notifier smtpNotifier() { return new SmtpNotifier(); }
}

@Bean
@ConditionalOnProperty(name = "library.reminders.enabled", havingValue = "true")
ReminderJob reminderJob() { … }
`),
        code(J`
// Sự kiện: tách rời "ai gây ra" và "ai phản ứng" (Observer pattern, bài 23)
public record LoanCreated(String loanId, String memberId) { }

@Service
class LoanService {
    private final ApplicationEventPublisher events;
    LoanService(ApplicationEventPublisher events) { this.events = events; }

    void borrow(…) { … events.publishEvent(new LoanCreated(id, memberId)); }
}

@Component
class LoanAuditListener {
    @EventListener
    void on(LoanCreated e) { log.info("Loan created {}", e.loanId()); }
}
`),

        h('8. Tự dựng container không cần Boot'),
        code(J`
void main() {
    try (var ctx = new AnnotationConfigApplicationContext(AppConfig.class)) {
        LoanService svc = ctx.getBean(LoanService.class);
        System.out.println(ctx.getBeanDefinitionCount() + " bean");
    }   // close() gọi @PreDestroy
}
`, { title: 'Spring thuần' }),
        note('Spring Boot không thêm phép màu nào ngoài những thứ này: nó tạo sẵn <code>ApplicationContext</code>, quét component, và <em>tự cấu hình thêm bean</em> dựa trên thư viện bạn có (bài 31). Hiểu container là hiểu một nửa Spring.'),
        warn('<strong>Phụ thuộc vòng</strong> (A cần B, B cần A) mặc định bị Spring Boot cấm (<code>spring.main.allow-circular-references=false</code>). Đừng bật lại: hãy tách logic chung ra bean thứ ba, đổi hướng phụ thuộc, hoặc dùng sự kiện.'),
      ],
      summary: [
        'Container IoC tạo, nối và quản lý bean; code của bạn chỉ khai báo phụ thuộc ở constructor.',
        '<code>@Component/@Service/@Repository</code> cho class của bạn, <code>@Bean</code> cho class bên ngoài.',
        'Ưu tiên constructor injection; xử lý nhiều bean bằng <code>@Primary</code>, <code>@Qualifier</code>, <code>List&lt;T&gt;</code>.',
        'Bean mặc định là singleton, dùng chung đa luồng nên phải stateless.',
        'Vòng đời: tạo → tiêm → <code>@PostConstruct</code> → dùng → <code>@PreDestroy</code>; Spring có thể bọc proxy ở giữa.',
      ],
      exercises: [
        { title: 'Container thuần Spring', desc: 'Tạo dự án Maven chỉ phụ thuộc <code>spring-context</code> (không Boot). Viết <code>LoanService</code>, <code>ItemRepository</code> (in-memory) và <code>Notifier</code>, nối bằng <code>@Configuration</code>; lấy bean ra từ <code>AnnotationConfigApplicationContext</code>.', hint: 'Dùng <code>@ComponentScan("com.example.library")</code> trên lớp cấu hình.' },
        { title: 'Hai Notifier', desc: 'Tạo <code>EmailNotifier</code> và <code>SmsNotifier</code>. Thử bỏ <code>@Primary</code> để thấy lỗi <code>NoUniqueBeanDefinitionException</code>, rồi sửa bằng <code>@Primary</code> và bằng <code>@Qualifier</code>. Thêm <code>List&lt;Notifier&gt;</code> để gửi qua mọi kênh.', hint: 'Đọc kỹ thông báo lỗi: Spring liệt kê các bean ứng viên.' },
        { title: 'Chứng minh singleton chia sẻ trạng thái', desc: 'Viết bean singleton có field <code>int counter</code> tăng mỗi lần gọi, gọi từ hai luồng. Quan sát race condition (bài 18) và sửa. Sau đó đổi sang scope <code>prototype</code> và quan sát sự khác biệt.', hint: 'Rút ra: bean singleton không nên giữ trạng thái khả biến.' },
        { title: 'Quan sát vòng đời', desc: 'Tạo bean in log ở constructor, <code>@PostConstruct</code>, <code>@PreDestroy</code> và <code>BeanPostProcessor</code>. Xác nhận thứ tự trong sơ đồ vòng đời.', hint: 'Cho <code>BeanPostProcessor</code> in tên bean mà nó xử lý; nhớ đóng context để thấy <code>@PreDestroy</code>.' },
      ],
      quiz: [
        { q: 'Vì sao constructor injection được khuyến nghị hơn field injection?', options: ['Chạy nhanh hơn', 'Cho phép field final, dễ tạo trong unit test không cần Spring, phụ thuộc hiện rõ ở chữ ký', 'Field injection bị cấm trong Java 25', 'Chỉ constructor mới hỗ trợ interface'], answer: 1, explain: 'Constructor injection giúp đối tượng bất biến, dễ test và lộ rõ mức độ phụ thuộc.' },
        { q: 'Có hai bean cùng kiểu <code>Notifier</code> và không có <code>@Primary</code>/<code>@Qualifier</code>. Điều gì xảy ra khi khởi động?', options: ['Spring chọn ngẫu nhiên', 'Spring chọn bean đầu tiên theo bảng chữ cái', 'Lỗi <code>NoUniqueBeanDefinitionException</code>', 'Cả hai được tiêm'], answer: 2, explain: 'Spring không đoán: bạn phải chỉ rõ bằng <code>@Primary</code> hoặc <code>@Qualifier</code>.' },
        { q: 'Vì sao không nên lưu dữ liệu của người dùng hiện tại vào field của một <code>@Service</code> mặc định?', options: ['Vì @Service chỉ dành cho static', 'Vì bean là singleton dùng chung giữa mọi request/luồng', 'Vì field không được private', 'Vì Spring cấm'], answer: 1, explain: 'Một instance phục vụ mọi request đồng thời, nên trạng thái khả biến bị lẫn giữa người dùng.' },
        { q: 'Khi nào Spring có thể bọc bean bằng proxy trong vòng đời?', options: ['Trước khi gọi constructor', 'Sau bước khởi tạo (BeanPostProcessor sau init)', 'Chỉ khi ứng dụng tắt', 'Không bao giờ'], answer: 1, explain: 'Các BeanPostProcessor chạy sau khi khởi tạo và có thể thay bean bằng proxy (ví dụ để thêm giao dịch).' },
      ],
    },

    /* ───────────────────────── BÀI 30 ───────────────────────── */
    30: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Tạo dự án Spring Boot bằng Spring Initializr và đọc hiểu mọi thành phần được sinh ra',
        'Hiểu @SpringBootApplication làm những gì và quy tắc đặt package',
        'Biết các cách chạy: IDE, spring-boot:run, java -jar, đóng gói image',
        'Chọn đúng starter cho Spring Boot 4; dùng DevTools hợp lý',
      ],
      blocks: [
        h('1. Spring Initializr'),
        p('Truy cập <a href="https://start.spring.io" target="_blank" rel="noopener noreferrer">start.spring.io</a> (hoặc dùng wizard trong IntelliJ/VS Code). Chọn:'),
        table(['Mục', 'Gợi ý cho khoá học'], [
          ['Project', 'Maven'],
          ['Language', 'Java'],
          ['Spring Boot', 'Dòng 4.x ổn định mới nhất (khoá học nhắm tới 4.2.x)'],
          ['Packaging', 'Jar'],
          ['Java', '25'],
          ['Group / Artifact', '<code>com.example</code> / <code>library</code>'],
          ['Dependencies', 'Spring Web (MVC), Validation, Spring Boot Actuator, Spring Boot DevTools'],
        ]),
        code(J`
curl https://start.spring.io/starter.zip \
  -d type=maven-project -d language=java -d javaVersion=25 \
  -d groupId=com.example -d artifactId=library -d name=library \
  -d dependencies=web,validation,actuator,devtools \
  -o library.zip
`, { lang: 'bash', title: 'Sinh dự án từ dòng lệnh' }),
        note('Tên (id) của dependency trên Initializr có thể thay đổi giữa các phiên bản Boot. Nếu lệnh trên báo lỗi id, hãy xem danh sách ở <code>start.spring.io</code> hoặc dùng giao diện web. Bản 4.2.0 vừa ở giai đoạn RC1 vào cuối tháng 10/2026; hãy kiểm tra <a href="https://spring.io/projects/spring-boot" target="_blank" rel="noopener noreferrer">spring.io/projects/spring-boot</a> xem bản GA hiện có, và dùng bản 4.x ổn định mới nhất nếu 4.2.0 chưa phát hành chính thức.'),

        h('2. Cấu trúc dự án được sinh ra'),
        code(J`
library/
├── pom.xml
├── mvnw, mvnw.cmd, .mvn/                    Maven Wrapper (bài 24)
└── src/
    ├── main/
    │   ├── java/com/example/library/
    │   │   └── LibraryApplication.java      lớp khởi động
    │   └── resources/
    │       ├── application.properties       cấu hình (nên đổi sang application.yml)
    │       ├── static/                      file tĩnh (html, css, js)
    │       └── templates/                   template phía server (nếu dùng)
    └── test/java/com/example/library/
        └── LibraryApplicationTests.java     test khởi động ngữ cảnh
`, { lang: 'text' }),
        code(J`
<parent>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-parent</artifactId>
  <version>4.2.0</version>              <!-- hoặc bản 4.x ổn định mới nhất bạn chọn -->
  <relativePath/>
</parent>

<properties>
  <java.version>25</java.version>
</properties>

<dependencies>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc</artifactId>         <!-- Boot 4: thay cho spring-boot-starter-web -->
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-validation</artifactId>
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-devtools</artifactId>
    <scope>runtime</scope>
    <optional>true</optional>
  </dependency>

  <dependency>                                                   <!-- test starter đi kèm công nghệ web -->
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc-test</artifactId>
    <scope>test</scope>
  </dependency>
</dependencies>

<build>
  <plugins>
    <plugin>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-maven-plugin</artifactId>
    </plugin>
  </plugins>
</build>
`, { lang: 'xml', title: 'pom.xml (rút gọn)' }),
        ul([
          '<strong><code>spring-boot-starter-parent</code></strong> là BOM + cấu hình sẵn plugin (bài 24): bạn khai báo starter <em>không ghi version</em>.',
          'Ở Boot 4, <strong>mỗi công nghệ có starter chính và starter test riêng</strong>: <code>spring-boot-starter-webmvc</code> đi với <code>spring-boot-starter-webmvc-test</code>; tương tự <code>…-data-jpa-test</code>, <code>…-security-test</code>… Starter test đã kéo theo <code>spring-boot-starter-test</code> (JUnit, Mockito, AssertJ).',
          '<code>spring-boot-starter-web</code> cũ vẫn còn nhưng đã <strong>deprecated</strong> và sẽ bị gỡ; dự án mới dùng <code>spring-boot-starter-webmvc</code>.',
          'Initializr tự sinh đúng các tên này, nên khi tạo dự án mới bạn không phải nhớ.',
        ]),

        h('3. @SpringBootApplication'),
        code(J`
@SpringBootApplication
public class LibraryApplication {
    public static void main(String[] args) {
        SpringApplication.run(LibraryApplication.class, args);
    }
}
`, { title: 'LibraryApplication.java' }),
        p('<code>@SpringBootApplication</code> là ba annotation gộp lại:'),
        table(['Annotation', 'Vai trò'], [
          ['<code>@SpringBootConfiguration</code>', 'Lớp này là một lớp cấu hình (<code>@Configuration</code>)'],
          ['<code>@EnableAutoConfiguration</code>', 'Bật cấu hình tự động dựa trên thư viện có trong classpath (bài 31)'],
          ['<code>@ComponentScan</code>', 'Quét <code>@Component</code> trong package này <strong>và các package con</strong>'],
        ]),
        warn('<strong>Quy tắc package gốc:</strong> đặt lớp <code>@SpringBootApplication</code> ở package gốc (<code>com.example.library</code>) và các lớp khác ở package con. Nếu bạn đặt class <code>@Service</code> ở package ngang hàng (<code>com.example.other</code>), nó sẽ không được quét và bạn nhận lỗi "không tìm thấy bean".'),
        code(J`
com.example.library
├── LibraryApplication            @SpringBootApplication
├── item/                         tổ chức theo tính năng (package-by-feature) — khuyến nghị
│   ├── Item.java
│   ├── ItemController.java
│   ├── ItemService.java
│   └── ItemRepository.java
└── loan/
    ├── Loan.java
    ├── LoanController.java …
`, { lang: 'text', title: 'Gợi ý tổ chức' }),
        tip('Tổ chức <strong>theo tính năng</strong> (<code>item/</code>, <code>loan/</code>) thay vì theo tầng (<code>controller/</code>, <code>service/</code>, <code>repository/</code>) giúp mỗi tính năng tự chứa, dễ tách module sau này (Spring Modulith, bài 72).'),

        h('4. Chạy ứng dụng'),
        code(J`
./mvnw spring-boot:run                     # chạy trực tiếp từ mã nguồn (hợp khi phát triển)

./mvnw clean package                       # đóng gói jar có thể chạy độc lập ("fat jar")
java -jar target/library-0.0.1-SNAPSHOT.jar

./mvnw spring-boot:build-image             # tạo container image bằng Cloud Native Buildpacks (bài 64)

java -jar app.jar --server.port=9090 --spring.profiles.active=prod    # tham số dòng lệnh ghi đè cấu hình
`, { lang: 'bash' }),
        p('Khi chạy, Boot khởi tạo <code>ApplicationContext</code>, quét và tạo bean, cấu hình tự động, khởi động <strong>Tomcat nhúng</strong> (cổng 8080 mặc định). Bạn không cần cài hay deploy lên server riêng.'),
        h3('Endpoint đầu tiên'),
        code(J`
@RestController
class HelloController {

    @GetMapping("/api/hello")
    Map<String, String> hello() {
        return Map.of("message", "xin chào Spring Boot 4");
    }
}
`),
        code(J`
curl http://localhost:8080/api/hello
# {"message":"xin chào Spring Boot 4"}

curl http://localhost:8080/actuator/health
# {"status":"UP"}
`, { lang: 'bash' }),
        p('Để chạy code ngay khi ứng dụng sẵn sàng:'),
        code(J`
@Component
class StartupLogger implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(StartupLogger.class);

    @Override
    public void run(ApplicationArguments args) {
        log.info("Library đã sẵn sàng, profile = {}", Arrays.toString(env.getActiveProfiles()));
    }
}
`),

        h('5. DevTools'),
        ul([
          '<strong>Tự khởi động lại</strong> nhanh khi class thay đổi trong classpath (dùng hai classloader nên nhanh hơn khởi động lạnh).',
          '<strong>Live reload</strong> của trình duyệt: ở Boot 4 đã <em>tắt mặc định</em>; bật bằng <code>spring.devtools.livereload.enabled=true</code>.',
          '<strong>Chỉ dùng khi phát triển</strong>: tự bị vô hiệu khi chạy bằng <code>java -jar</code>; đừng đưa vào bản sản phẩm (đã khai báo <code>optional</code> như trên).',
        ]),
        tip('Tạo file <code>requests.http</code> trong dự án (IntelliJ HTTP Client / VS Code REST Client) để lưu sẵn các lời gọi thử: <code>GET http://localhost:8080/api/hello</code>. Cả đội dùng chung, nhanh hơn curl.'),
        note('Để đảm bảo cấu hình đúng, hãy đổi <code>application.properties</code> thành <code>application.yml</code> (bài 32) và xoá những dependency bạn chưa dùng: mỗi starter kéo theo một phần cấu hình tự động.'),
      ],
      summary: [
        'Initializr sinh dự án với <code>spring-boot-starter-parent</code>, starter, plugin Maven và class khởi động.',
        'Boot 4: <code>spring-boot-starter-webmvc</code> (+ <code>-webmvc-test</code>); starter <code>web</code> cũ đã deprecated.',
        '<code>@SpringBootApplication</code> = cấu hình + tự cấu hình + quét component; giữ package gốc.',
        'Chạy bằng <code>spring-boot:run</code> hoặc <code>java -jar</code>; Tomcat đã được nhúng sẵn.',
        'DevTools chỉ để phát triển; live reload tắt mặc định ở Boot 4.',
      ],
      exercises: [
        { title: 'Tạo dự án Library', desc: 'Sinh dự án <code>library</code> bằng Initializr (hoặc curl), mở trong IDE, chạy và gọi <code>/api/hello</code> và <code>/actuator/health</code>.', hint: 'Nếu cổng 8080 bận, chạy với <code>--server.port=9090</code>.' },
        { title: 'Đọc hiểu cấu trúc', desc: 'Giải thích bằng lời của bạn vai trò của từng dòng trong <code>pom.xml</code> và từng annotation trong <code>@SpringBootApplication</code>. Thử đặt một <code>@Service</code> ở package ngang hàng và quan sát lỗi.', hint: 'Dùng <code>./mvnw dependency:tree</code> để xem starter kéo theo những thư viện nào.' },
        { title: 'Đóng gói và chạy jar', desc: 'Build jar, chạy bằng <code>java -jar</code>, đổi cổng và profile bằng tham số dòng lệnh. Giải nén jar (<code>jar tf</code>) để xem cấu trúc <code>BOOT-INF</code>.', hint: 'Các thư viện nằm trong <code>BOOT-INF/lib</code>.' },
        { title: 'Tổ chức theo tính năng', desc: 'Tạo hai package <code>item</code> và <code>loan</code>, mỗi package có controller và service giả lập. Xác nhận cả hai được quét.', hint: 'Mọi package đều là con của <code>com.example.library</code>.' },
      ],
      quiz: [
        { q: 'Ở Spring Boot 4, starter nào dùng cho ứng dụng web MVC?', options: ['<code>spring-boot-starter-web</code> (khuyến nghị mới)', '<code>spring-boot-starter-webmvc</code>', '<code>spring-boot-starter-servlet</code>', '<code>spring-boot-starter-rest</code>'], answer: 1, explain: 'Boot 4 đổi tên theo quy ước <code>spring-boot-starter-&lt;công nghệ&gt;</code>; starter <code>web</code> cũ bị deprecated.' },
        { q: 'Vì sao một <code>@Service</code> ở package <code>com.example.other</code> không được tạo bean khi lớp chính ở <code>com.example.library</code>?', options: ['Vì @Service chỉ chạy ở package gốc', 'Vì component scan chỉ quét package của lớp chính và các package con', 'Vì thiếu @Autowired', 'Vì tên package có chữ other'], answer: 1, explain: 'Hãy đặt lớp <code>@SpringBootApplication</code> ở package gốc của dự án.' },
        { q: '<code>@SpringBootApplication</code> bao gồm những gì?', options: ['<code>@Configuration</code>, <code>@EnableAutoConfiguration</code>, <code>@ComponentScan</code>', 'Chỉ <code>@ComponentScan</code>', '<code>@Controller</code> và <code>@Service</code>', '<code>@Bean</code>, <code>@Value</code>'], answer: 0, explain: 'Ba chức năng: lớp cấu hình, tự cấu hình và quét component.' },
      ],
    },

    /* ───────────────────────── BÀI 31 ───────────────────────── */
    31: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Hiểu cách auto-configuration quyết định bean nào được tạo (điều kiện, nguyên tắc "lùi lại")',
        'Dùng condition report để chẩn đoán vì sao một bean có/không xuất hiện',
        'Ghi đè, loại trừ cấu hình tự động đúng cách',
        'Nắm cấu trúc module hoá của Spring Boot 4: starter, test starter, classic starter',
        'Tự viết một auto-configuration nhỏ',
      ],
      blocks: [
        h('1. Auto-configuration hoạt động ra sao?'),
        p('Bạn thêm <code>spring-boot-starter-webmvc</code> và tự dưng có Tomcat, <code>DispatcherServlet</code>, bộ chuyển đổi JSON. Bạn thêm driver PostgreSQL và một <code>DataSource</code> xuất hiện. Đó là <strong>auto-configuration</strong>: các lớp <code>@Configuration</code> do Boot cung cấp, được bật khi <em>điều kiện thoả mãn</em>.'),
        code(J`
1. @EnableAutoConfiguration (trong @SpringBootApplication) đọc danh sách trong
   META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports   (có ở mỗi module Boot)
2. Mỗi lớp auto-config có điều kiện:
     @ConditionalOnClass(DataSource.class)          // thư viện có trên classpath?
     @ConditionalOnMissingBean(DataSource.class)    // người dùng chưa tự khai báo?
     @ConditionalOnProperty(...)                    // thuộc tính cấu hình?
3. Điều kiện đúng → bean được tạo; sai → bỏ qua.
`, { lang: 'text' }),
        table(['Điều kiện', 'Nghĩa'], [
          ['<code>@ConditionalOnClass</code> / <code>OnMissingClass</code>', 'Có/không có class trên classpath (tức có/không có thư viện)'],
          ['<code>@ConditionalOnBean</code> / <code>OnMissingBean</code>', 'Đã có/chưa có bean thuộc kiểu đó'],
          ['<code>@ConditionalOnProperty</code>', 'Thuộc tính có giá trị chỉ định'],
          ['<code>@ConditionalOnWebApplication</code>', 'Là ứng dụng web (servlet / reactive)'],
          ['<code>@ConditionalOnMissingBean</code> trên <code>@Bean</code>', 'Nguyên tắc <strong>"back off"</strong>: Boot chỉ đưa bean mặc định nếu bạn chưa tự định nghĩa'],
        ]),
        note('<strong>Nguyên tắc vàng:</strong> cấu hình của bạn luôn thắng. Khai báo bean cùng kiểu và Boot lùi lại. Đây là lý do bạn có thể tuỳ biến mà không phải "tắt" gì cả.'),

        h('2. Nhìn thấy bên trong'),
        code(J`
./mvnw spring-boot:run --debug               # hoặc: debug=true trong application.yml
# In ra "CONDITIONS EVALUATION REPORT":
#   Positive matches:  các auto-config đã được bật, kèm lý do
#   Negative matches:  các auto-config bị bỏ qua, kèm điều kiện nào không thoả
#   Exclusions / Unconditional classes

curl http://localhost:8080/actuator/conditions   # cùng thông tin lúc đang chạy (cần bật endpoint, bài 37)
curl http://localhost:8080/actuator/beans        # danh sách bean đang có
`, { lang: 'bash' }),
        tip('Khi ứng dụng "không hoạt động như mong đợi" (thiếu bean, cấu hình không ăn), việc đầu tiên: chạy với <code>--debug</code> và tìm lớp auto-config liên quan trong <em>Negative matches</em>. Thông báo thường chỉ rõ thiếu class hay thiếu thuộc tính nào.'),

        h('3. Ghi đè và loại trừ'),
        code(J`
@Configuration
class MyConfig {

    @Bean                                      // Boot tạo bean mặc định cùng kiểu → lùi lại
    Clock clock() { return Clock.fixed(Instant.parse("2026-12-04T00:00:00Z"), ZoneOffset.UTC); }
}

// Muốn tắt hẳn một auto-config:
@SpringBootApplication(excludeName = "org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration")
class LibraryApplication { … }
// hoặc trong cấu hình: spring.autoconfigure.exclude=<tên đầy đủ của lớp>
`),
        warn('Tên lớp và package của auto-configuration <strong>đã thay đổi ở Boot 4</strong> do module hoá (mỗi module có package gốc <code>org.springframework.boot.&lt;công nghệ&gt;</code>). Đừng sao chép tên cũ từ bài viết dành cho Boot 3; hãy dùng IDE hoặc <code>--debug</code> để lấy tên chính xác.'),

        h('4. Spring Boot 4: kiến trúc module hoá'),
        p('Trước Boot 4, hai jar khổng lồ (<code>spring-boot-autoconfigure</code> và <code>spring-boot-test-autoconfigure</code>) chứa cấu hình cho mọi công nghệ. Boot 4 <strong>tách thành các module nhỏ, tập trung</strong>, mỗi module một công nghệ:'),
        table(['Loại', 'Quy ước tên', 'Ví dụ'], [
          ['Module', '<code>spring-boot-&lt;công nghệ&gt;</code>', '<code>spring-boot-webmvc</code>'],
          ['Starter', '<code>spring-boot-starter-&lt;công nghệ&gt;</code>', '<code>spring-boot-starter-webmvc</code>'],
          ['Module test', '<code>spring-boot-&lt;công nghệ&gt;-test</code>', '<code>spring-boot-webmvc-test</code>'],
          ['Starter test', '<code>spring-boot-starter-&lt;công nghệ&gt;-test</code>', '<code>spring-boot-starter-webmvc-test</code>'],
        ]),
        p('Lợi ích: ứng dụng chỉ nạp phần cấu hình nó cần (nhỏ hơn, khởi động nhanh hơn, tránh xung đột). Một vài thay đổi nên biết khi đọc tài liệu cũ:'),
        table(['Boot 3 / cũ', 'Boot 4'], [
          ['<code>spring-boot-starter-web</code>', '<code>spring-boot-starter-webmvc</code> (cũ deprecated)'],
          ['<code>spring-boot-starter-aop</code>', '<code>spring-boot-starter-aspectj</code> (kiểm tra xem bạn có thực sự cần)'],
          ['<code>spring-boot-starter-oauth2-resource-server</code>', '<code>spring-boot-starter-security-oauth2-resource-server</code>'],
          ['Flyway/Liquibase chỉ cần thư viện', 'Cần <code>spring-boot-starter-flyway</code> / <code>-liquibase</code>'],
          ['Một <code>spring-boot-starter-test</code> chung', 'Test starter theo công nghệ, mỗi cái kéo theo <code>spring-boot-starter-test</code>'],
        ]),
        note('Khi nâng cấp dự án Boot 3 lên Boot 4, có hai trợ thủ: <strong>classic starters</strong> (<code>spring-boot-starter-classic</code>, <code>spring-boot-starter-test-classic</code>) cho phép dự án cũ chạy với mọi module như trước, sau đó bạn dần thay bằng starter chuyên biệt; và <strong><code>spring-boot-properties-migrator</code></strong> (scope runtime) tự báo/ánh xạ các thuộc tính đã đổi tên lúc khởi động. Hãy gỡ chúng sau khi di chuyển xong.'),

        h('5. Tự viết một auto-configuration'),
        p('Giả sử bạn viết thư viện <code>greeter</code> dùng chung nhiều dự án. Bạn muốn ai thêm thư viện thì có ngay bean <code>Greeter</code>, nhưng vẫn ghi đè được.'),
        code(J`
@ConfigurationProperties(prefix = "greeter")
public record GreeterProperties(@DefaultValue("Xin chào") String greeting) { }

public class Greeter {
    private final String greeting;
    public Greeter(String greeting) { this.greeting = greeting; }
    public String greet(String name) { return greeting + ", " + name + "!"; }
}

@AutoConfiguration
@ConditionalOnClass(Greeter.class)
@EnableConfigurationProperties(GreeterProperties.class)
public class GreeterAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean                  // người dùng tự khai báo Greeter → lùi lại
    Greeter greeter(GreeterProperties props) {
        return new Greeter(props.greeting());
    }
}
`, { title: 'greeter-spring-boot-autoconfigure' }),
        code(J`
com.example.greeter.GreeterAutoConfiguration
`, { lang: 'text', title: 'src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports' }),
        p('Người dùng thư viện chỉ cần thêm dependency, rồi tuỳ chọn <code>greeter.greeting=Chào</code> trong <code>application.yml</code>. Đó chính là cách mọi starter bạn đã dùng được tạo ra.'),
        tip('Đặt tên theo quy ước: thư viện của bên thứ ba nên đặt <code>acme-spring-boot-starter</code>; tên bắt đầu bằng <code>spring-boot-</code> dành cho dự án chính thức của Spring.'),
      ],
      summary: [
        'Auto-config = các lớp <code>@Configuration</code> có điều kiện, nạp qua file <code>.imports</code>.',
        'Boot "lùi lại" khi bạn tự khai báo bean cùng kiểu (<code>@ConditionalOnMissingBean</code>).',
        'Chẩn đoán bằng <code>--debug</code> (condition report) hoặc <code>/actuator/conditions</code>.',
        'Boot 4 module hoá: module/starter/test starter theo công nghệ; có classic starters và properties migrator để chuyển đổi.',
      ],
      exercises: [
        { title: 'Đọc condition report', desc: 'Chạy dự án với <code>--debug</code>. Tìm 3 auto-config thuộc Positive matches và 3 thuộc Negative matches; giải thích điều kiện nào quyết định mỗi cái.', hint: 'Ví dụ: <code>DataSourceAutoConfiguration</code> bị bỏ qua nếu không có driver/JDBC trong classpath.' },
        { title: 'Back off thực nghiệm', desc: 'Khai báo bean <code>Clock</code> của riêng bạn rồi chứng minh bằng <code>/actuator/beans</code> hoặc debug rằng bạn là người "thắng". Thử với <code>JsonMapper</code> (Jackson 3): định nghĩa bean riêng và quan sát điều gì thay đổi.', hint: 'Ở Boot 4, để thay mapper tự cấu hình bạn phải định nghĩa bean <code>JsonMapper</code>, không phải <code>ObjectMapper</code>.' },
        { title: 'Viết starter greeter', desc: 'Tạo module Maven <code>greeter</code> chứa <code>GreeterAutoConfiguration</code> và file <code>.imports</code>. Cài vào kho cục bộ (<code>./mvnw install</code>), thêm vào dự án Library, và dùng <code>Greeter</code> mà không khai báo gì.', hint: 'Kiểm tra bằng <code>--debug</code> rằng <code>GreeterAutoConfiguration</code> nằm ở Positive matches.' },
        { title: 'Thu gọn dependency', desc: 'Dự án có <code>spring-boot-starter-webmvc</code> và <code>spring-boot-starter-validation</code>. So sánh <code>dependency:tree</code> và thời gian khởi động khi bỏ bớt dependency không dùng. Bonus: thử <code>spring-boot-starter-classic</code> để thấy sự khác biệt.', hint: 'Dùng <code>./mvnw dependency:tree | wc -l</code> để so sánh quy mô.' },
      ],
      quiz: [
        { q: '<code>@ConditionalOnMissingBean</code> trên một <code>@Bean</code> của auto-config có tác dụng gì?', options: ['Bắt buộc bean phải tồn tại', 'Chỉ tạo bean mặc định nếu bạn chưa tự khai báo bean cùng kiểu', 'Xoá bean của bạn', 'Tắt auto-config'], answer: 1, explain: 'Đây là cơ chế "back off": cấu hình của bạn luôn được ưu tiên.' },
        { q: 'Cách nhanh nhất để biết vì sao một auto-configuration không được áp dụng?', options: ['Đoán', 'Chạy với <code>--debug</code> và xem Negative matches', 'Xoá <code>~/.m2</code>', 'Đổi phiên bản Java'], answer: 1, explain: 'Condition report liệt kê từng auto-config đã/không được bật cùng điều kiện cụ thể.' },
        { q: 'Mục đích của "classic starters" ở Boot 4?', options: ['Dành cho dự án mới', 'Giúp dự án cũ chạy với mọi module như trước khi bạn chuyển dần sang starter chuyên biệt', 'Thay thế Maven', 'Tăng tốc khởi động'], answer: 1, explain: 'Chúng cung cấp mọi module nhưng không kéo theo transitive dependency; nên dùng tạm trong quá trình nâng cấp.' },
      ],
    },

    /* ───────────────────────── BÀI 32 ───────────────────────── */
    32: {
      time: '100 phút', level: 'Trung cấp',
      goals: [
        'Viết cấu hình bằng application.yml, hiểu thứ tự ưu tiên giữa các nguồn',
        'Dùng profile để tách cấu hình theo môi trường',
        'Ràng buộc cấu hình an toàn kiểu bằng @ConfigurationProperties với record và validation',
        'Quản lý bí mật đúng cách; áp dụng nguyên tắc 12-factor',
      ],
      blocks: [
        h('1. application.yml'),
        code(J`
spring:
  application:
    name: library

server:
  port: 8080

library:
  loan:
    max-items: 3
    default-period: 14d            # Duration: hiểu 14d, 12h, 30m, 5s
  fine:
    per-day: 2000
  reminders:
    enabled: false
`, { lang: 'yaml', title: 'src/main/resources/application.yml' }),
        warn('YAML nhạy cảm với <strong>thụt lề</strong> (dùng khoảng trắng, không dùng tab) và với các giá trị như <code>yes</code>, <code>no</code>, <code>on</code>, <code>off</code>, <code>001</code>. Khi nghi ngờ, đặt trong dấu nháy: <code>"on"</code>.'),

        h('2. Thứ tự ưu tiên của các nguồn cấu hình'),
        p('Cùng một khoá có thể được đặt ở nhiều nơi. Nguồn <strong>ở trên</strong> thắng nguồn ở dưới (rút gọn):'),
        ol([
          'Tham số dòng lệnh: <code>--server.port=9090</code>',
          'Biến môi trường hệ điều hành (và <code>SPRING_APPLICATION_JSON</code>)',
          'File <code>application-{profile}.yml</code> (ngoài jar, rồi trong jar)',
          'File <code>application.yml</code> (ngoài jar, rồi trong jar)',
          'Giá trị mặc định trong code (<code>@DefaultValue</code>, <code>@Value("${x:default}")</code>)',
        ]),
        p('Quy tắc <strong>relaxed binding</strong> cho phép viết cùng một khoá nhiều cách:'),
        table(['Nơi dùng', 'Cách viết'], [
          ['<code>application.yml</code> (khuyến nghị)', '<code>library.loan.max-items</code> (kebab-case)'],
          ['Biến môi trường', '<code>LIBRARY_LOAN_MAXITEMS</code> hoặc <code>LIBRARY_LOAN_MAX_ITEMS</code> (chữ hoa, dấu gạch dưới)'],
          ['Tham số dòng lệnh', '<code>--library.loan.max-items=5</code>'],
        ]),
        tip('Trong container và Kubernetes, bạn cấu hình ứng dụng bằng <strong>biến môi trường</strong> (bài 64–67): cùng một image chạy ở mọi môi trường, chỉ khác cấu hình bên ngoài.'),

        h('3. Profile — cấu hình theo môi trường'),
        code(J`
# application.yml: phần chung
spring:
  application:
    name: library
library:
  loan:
    max-items: 3

---                                           # tách tài liệu YAML: phần dành cho profile dev
spring:
  config:
    activate:
      on-profile: dev
logging:
  level:
    com.example.library: DEBUG

---
spring:
  config:
    activate:
      on-profile: prod
logging:
  level:
    root: WARN
`, { lang: 'yaml' }),
        code(J`
# Chọn profile
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
java -jar app.jar --spring.profiles.active=prod
SPRING_PROFILES_ACTIVE=prod java -jar app.jar        # hoặc biến môi trường
`, { lang: 'bash' }),
        ul([
          'Có thể tách file riêng: <code>application-dev.yml</code>, <code>application-prod.yml</code>.',
          'Có thể bật nhiều profile cùng lúc: <code>--spring.profiles.active=prod,metrics</code>.',
          'Profile dùng được trong code: <code>@Profile("dev")</code> trên bean (bài 29).',
          '<strong>Đừng</strong> nhét sự khác biệt về logic nghiệp vụ vào profile; chỉ dùng cho khác biệt về <em>hạ tầng/cấu hình</em> (nguồn dữ liệu, mức log, tích hợp).',
        ]),

        h('4. @Value và @ConfigurationProperties'),
        code(J`
@Service
class ReminderService {
    @Value("§{library.reminders.enabled:false}")      // :false là giá trị mặc định
    private boolean enabled;                          // rải rác, không kiểm tra, khó test
}
`, { title: '@Value — dùng cho giá trị đơn lẻ' }),
        p('Với nhóm cấu hình, hãy ràng buộc vào một <strong>record bất biến</strong>: an toàn kiểu, gom nhóm, kiểm tra hợp lệ ngay khi khởi động.'),
        code(J`
@ConfigurationProperties(prefix = "library")
@Validated
public record LibraryProperties(
        @Valid Loan loan,
        @Valid Fine fine,
        @DefaultValue Reminders reminders) {

    public record Loan(
            @DefaultValue("3") @Min(1) @Max(20) int maxItems,
            @DefaultValue("14d") Duration defaultPeriod) { }

    public record Fine(@DefaultValue("2000") @PositiveOrZero long perDay) { }

    public record Reminders(@DefaultValue("false") boolean enabled,
                            @DefaultValue("2d") Duration before) { }
}
`, { title: 'LibraryProperties.java' }),
        code(J`
@SpringBootApplication
@ConfigurationPropertiesScan                    // tự quét mọi @ConfigurationProperties
public class LibraryApplication { … }

@Service
class LoanService {
    private final LibraryProperties props;
    LoanService(LibraryProperties props) { this.props = props; }

    void checkLimit(long current) {
        if (current >= props.loan().maxItems()) throw new LoanLimitExceededException();
    }
}
`),
        table(['', '@Value', '@ConfigurationProperties'], [
          ['Kiểu dữ liệu', 'Từng giá trị', 'Cấu trúc lồng nhau, <code>Duration</code>, <code>DataSize</code>, list, map, enum'],
          ['Kiểm tra hợp lệ', 'Không', 'Có: <code>@Validated</code> + Jakarta Validation; sai là ứng dụng <strong>không khởi động</strong>'],
          ['Gợi ý trong IDE', 'Không', 'Có (thêm <code>spring-boot-configuration-processor</code> để sinh metadata)'],
          ['Test', 'Khó', 'Dễ: <code>new LibraryProperties(…)</code>'],
        ]),
        note('Nếu cấu hình thiếu hoặc sai ràng buộc, ứng dụng thất bại ngay khi khởi động với thông báo rõ ràng. Đây là điều bạn muốn ("fail fast"), tốt hơn nhiều so với lỗi chỉ lộ ra khi người dùng thật bấm vào tính năng đó.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-configuration-processor</artifactId>
  <optional>true</optional>
</dependency>
`, { lang: 'xml' }),

        h('5. Bí mật và 12-factor'),
        ul([
          '<strong>Không bao giờ</strong> commit mật khẩu, API key, token vào <code>application.yml</code> (bài 25). Dùng <strong>placeholder</strong> lấy từ biến môi trường, và đặt giá trị thật ở nơi triển khai.',
          'Với môi trường phát triển có thể dùng file <code>.env</code> hoặc file cấu hình cục bộ <em>nằm trong <code>.gitignore</code></em>.',
          'Trong môi trường thật dùng kho bí mật (Kubernetes Secret, Vault, AWS/GCP Secret Manager).',
          'Đừng in giá trị cấu hình nhạy cảm ra log; Actuator tự che các khoá có tên như <code>password</code>, <code>secret</code>, <code>token</code> ở <code>/actuator/env</code>.',
        ]),
        code(J`
spring:
  datasource:
    url: jdbc:postgresql://§{DB_HOST:localhost}:5432/library
    username: §{DB_USER:library}
    password: §{DB_PASSWORD}                  # không có mặc định: thiếu biến môi trường thì ứng dụng không chạy
`, { lang: 'yaml' }),
        code(J`
# Nạp file cục bộ nếu có (không bắt buộc), file này nằm trong .gitignore
spring:
  config:
    import: optional:file:./local.yml
`, { lang: 'yaml' }),
        p('Các nguyên tắc <strong>12-factor</strong> liên quan: cấu hình lưu trong môi trường (không trong code), cùng một bản build chạy mọi nơi, log ra stdout, tiến trình phi trạng thái.'),
        tip('Xem cấu hình thực tế đang áp dụng: <code>/actuator/configprops</code> (các <code>@ConfigurationProperties</code>) và <code>/actuator/env</code> (mọi nguồn). Hữu ích khi hỏi "vì sao giá trị này lại là 5?".'),
      ],
      summary: [
        'Cấu hình ở <code>application.yml</code>; tham số dòng lệnh và biến môi trường thắng file.',
        'Profile tách khác biệt hạ tầng theo môi trường; chọn bằng <code>spring.profiles.active</code>.',
        'Dùng <code>@ConfigurationProperties</code> với record + validation thay cho nhiều <code>@Value</code> rải rác.',
        'Bí mật không vào Git: placeholder + biến môi trường / kho bí mật.',
      ],
      exercises: [
        { title: 'LibraryProperties', desc: 'Tạo record <code>LibraryProperties</code> như trên, viết <code>application.yml</code> đủ giá trị. Cố tình đặt <code>max-items: 0</code> và đọc thông báo lỗi khởi động. Thêm một endpoint (tạm thời) trả cấu hình hiện tại.', hint: 'Kiểm tra bằng <code>/actuator/configprops</code>.' },
        { title: 'Ba profile', desc: 'Tạo profile <code>dev</code>, <code>test</code>, <code>prod</code> với mức log, số mục tối đa khác nhau. Chạy từng profile và xác nhận bằng log/endpoint.', hint: 'Dùng cả hai cách: <code>---</code> trong một file và <code>application-dev.yml</code> riêng.' },
        { title: 'Thứ tự ưu tiên', desc: 'Đặt <code>library.loan.max-items</code> ở 4 nơi: yml, profile yml, biến môi trường, tham số dòng lệnh. Chạy và chứng minh thứ tự thắng thua.', hint: 'Biến môi trường: <code>LIBRARY_LOAN_MAXITEMS=7</code>.' },
        { title: 'Bí mật qua biến môi trường', desc: 'Cấu hình <code>library.api-key: ${LIBRARY_API_KEY}</code> không có mặc định. Quan sát ứng dụng báo lỗi khi thiếu biến, rồi đặt biến và xác nhận <code>/actuator/env</code> che giá trị.', hint: 'Spring báo "Could not resolve placeholder"; đây là hành vi mong muốn.' },
      ],
      quiz: [
        { q: 'Nguồn nào có độ ưu tiên cao hơn?', options: ['<code>application.yml</code> trong jar', 'Biến môi trường', 'Giá trị mặc định trong code', 'Tất cả như nhau'], answer: 1, explain: 'Biến môi trường và tham số dòng lệnh ghi đè file cấu hình trong jar.' },
        { q: 'Lợi ích lớn nhất của <code>@ConfigurationProperties</code> + <code>@Validated</code>?', options: ['Chạy nhanh hơn', 'Cấu hình sai bị phát hiện ngay lúc khởi động và có kiểu rõ ràng', 'Không cần file YAML', 'Chỉ dùng cho profile dev'], answer: 1, explain: 'Fail fast: ứng dụng không khởi động nếu cấu hình vi phạm ràng buộc.' },
        { q: 'Cách đúng để cấp mật khẩu database cho ứng dụng?', options: ['Ghi thẳng vào application.yml và commit', 'Placeholder trong yml, giá trị thật qua biến môi trường/kho bí mật', 'Ghi vào code Java', 'Gửi qua query string'], answer: 1, explain: 'Bí mật không vào kho mã nguồn; cấp từ môi trường triển khai.' },
      ],
    },

    /* ───────────────────────── BÀI 33 ───────────────────────── */
    33: {
      time: '130 phút', level: 'Trung cấp',
      goals: [
        'Hiểu luồng xử lý một request trong Spring MVC (DispatcherServlet, message converter)',
        'Viết REST controller: mapping, path/query/body, ResponseEntity, status code',
        'Dùng record làm DTO và Jakarta Validation để kiểm tra dữ liệu vào',
        'Tổ chức Controller → Service → Repository đúng trách nhiệm',
      ],
      blocks: [
        h('1. Một request đi qua những đâu?'),
        code(J`
HTTP request
   │
   ▼
Tomcat (nhúng) ─► Filter chain (log, security, CORS…)
   │
   ▼
DispatcherServlet                       ← "cổng trước" của Spring MVC
   │  1. HandlerMapping: GET /api/items/42 → ItemController.get(String id)
   │  2. Giải tham số: @PathVariable, @RequestParam, @RequestBody (JSON → record qua HttpMessageConverter + Jackson)
   │  3. Kiểm tra @Valid
   ▼
Controller method ─► Service ─► Repository
   │
   ▼  4. Giá trị trả về → HttpMessageConverter (record → JSON)
HTTP response            (lỗi: ExceptionHandler → ProblemDetail, bài 34)
`, { lang: 'text' }),

        h('2. Controller REST đầu tiên'),
        p('<code>@RestController</code> = <code>@Controller</code> + <code>@ResponseBody</code>: giá trị trả về được ghi thẳng vào body (JSON) thay vì tìm view.'),
        code(J`
public record ItemResponse(String id, String title, String author, boolean available) { }

public record CreateItemRequest(
        @NotBlank @Size(max = 200) String title,
        @NotBlank @Size(max = 100) String author,
        @Min(1) @Max(90) int loanDays) { }

public record PageResponse<T>(List<T> items, int page, int size, long totalItems) { }
`, { title: 'DTO (record)' }),
        code(J`
@RestController
@RequestMapping("/api/items")
class ItemController {

    private final ItemService service;

    ItemController(ItemService service) { this.service = service; }

    @GetMapping
    PageResponse<ItemResponse> list(@RequestParam(defaultValue = "") String query,
                                    @RequestParam(defaultValue = "0")  @Min(0) int page,
                                    @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return service.search(query, page, size);
    }

    @GetMapping("/{id}")
    ItemResponse get(@PathVariable String id) {
        return service.get(id);                               // ném ItemNotFoundException → 404 (bài 34)
    }

    @PostMapping
    ResponseEntity<ItemResponse> create(@Valid @RequestBody CreateItemRequest request,
                                        UriComponentsBuilder uri) {
        ItemResponse created = service.create(request);
        URI location = uri.path("/api/items/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);      // 201 + header Location
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)                          // 204
    void delete(@PathVariable String id) {
        service.delete(id);
    }
}
`, { title: 'ItemController.java' }),
        table(['Annotation', 'Lấy dữ liệu từ'], [
          ['<code>@PathVariable</code>', 'Phần trong đường dẫn: <code>/items/{id}</code>'],
          ['<code>@RequestParam</code>', 'Query string: <code>?page=2</code> (hoặc form)'],
          ['<code>@RequestBody</code>', 'Body, thường là JSON → object'],
          ['<code>@RequestHeader</code>', 'Header: <code>@RequestHeader("X-Request-Id")</code>'],
          ['<code>@GetMapping</code>, <code>@PostMapping</code>, <code>@PutMapping</code>, <code>@PatchMapping</code>, <code>@DeleteMapping</code>', 'Gắn method + đường dẫn (khớp với bảng ở bài 27)'],
        ]),
        tip('Trả <code>record</code> trực tiếp cho trường hợp 200 là gọn nhất. Dùng <code>ResponseEntity</code> khi cần kiểm soát status/header (201 + Location, 204, ETag). Mặc định: GET thành công = 200, method trả <code>void</code> = 200 (đặt <code>@ResponseStatus</code> nếu muốn 204).'),
        warn('Controller là <strong>lớp mỏng</strong>: chỉ chuyển HTTP ⇄ gọi service. Đừng đặt logic nghiệp vụ, truy cập DB hay giao dịch ở đây. Đừng trả entity/model nội bộ ra ngoài mà hãy dùng DTO riêng: để cấu trúc API và cấu trúc dữ liệu thay đổi độc lập.'),

        h('3. Validation (Jakarta Validation)'),
        p('Thêm <code>spring-boot-starter-validation</code>. Đặt ràng buộc ngay trên DTO bằng annotation; <code>@Valid</code> ở tham số kích hoạt kiểm tra trước khi vào method.'),
        table(['Annotation', 'Ý nghĩa'], [
          ['<code>@NotNull</code>, <code>@NotBlank</code>, <code>@NotEmpty</code>', 'Không null / không rỗng-không toàn khoảng trắng (String) / collection không rỗng'],
          ['<code>@Size(min, max)</code>', 'Độ dài chuỗi hoặc kích thước collection'],
          ['<code>@Min</code>, <code>@Max</code>, <code>@Positive</code>, <code>@PositiveOrZero</code>', 'Giới hạn số'],
          ['<code>@Email</code>, <code>@Pattern(regexp)</code>', 'Định dạng'],
          ['<code>@Past</code>, <code>@Future</code>', 'Ngày giờ'],
          ['<code>@Valid</code>', 'Kiểm tra đệ quy vào object lồng nhau'],
        ]),
        code(J`
public record RegisterMemberRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Email String email,
        @Valid @NotNull Address address) { }

public record Address(@NotBlank String street, @Pattern(regexp = "\\d{5,6}") String postalCode) { }
`),
        code(J`
// Ràng buộc trên tham số đơn (@RequestParam, @PathVariable): Spring 6.1+ kiểm tra sẵn,
// không cần @Validated ở class; vi phạm ném HandlerMethodValidationException (xử lý ở bài 34).
@GetMapping
PageResponse<ItemResponse> list(@RequestParam @Size(min = 2, max = 50) String query) { … }
`),
        note('Validation ở biên (DTO) chỉ kiểm tra <strong>hình thức</strong> (độ dài, định dạng, khoảng giá trị). Quy tắc nghiệp vụ ("hội viên đã mượn đủ 3 tài liệu") nằm ở service và được thể hiện bằng exception nghiệp vụ. Còn tính toàn vẹn cuối cùng vẫn do ràng buộc database bảo vệ (bài 26).'),

        h('4. Service và Repository'),
        code(J`
interface ItemRepository {
    Optional<Item> findById(String id);
    List<Item> search(String query, int offset, int limit);
    long count(String query);
    Item save(Item item);
    void deleteById(String id);
}

@Repository
class InMemoryItemRepository implements ItemRepository {
    private final Map<String, Item> store = new ConcurrentHashMap<>();
    // … cài đặt; giai đoạn 5 sẽ thay bằng Spring Data JPA mà controller/service không phải đổi
}

@Service
class ItemService {
    private final ItemRepository repo;
    ItemService(ItemRepository repo) { this.repo = repo; }

    ItemResponse get(String id) {
        return repo.findById(id).map(this::toResponse)
                   .orElseThrow(() -> new ItemNotFoundException(id));
    }

    ItemResponse create(CreateItemRequest req) {
        Item item = new Item(UUID.randomUUID().toString(), req.title(), req.author(), req.loanDays());
        return toResponse(repo.save(item));
    }

    private ItemResponse toResponse(Item i) { return new ItemResponse(i.id(), i.title(), i.author(), i.available()); }
}
`, { title: 'Phân tầng' }),
        table(['Tầng', 'Trách nhiệm', 'Không được làm'], [
          ['Controller', 'HTTP: đọc request, validate, gọi service, trả status/body', 'Logic nghiệp vụ, truy cập DB'],
          ['Service', 'Quy tắc nghiệp vụ, điều phối, giao dịch', 'Biết về HTTP (<code>HttpServletRequest</code>, status code)'],
          ['Repository', 'Lưu/đọc dữ liệu', 'Chứa quy tắc nghiệp vụ'],
        ]),

        h('5. Thử và kiểm tra'),
        code(J`
curl -i -X POST http://localhost:8080/api/items \
     -H "Content-Type: application/json" \
     -d '{"title":"Clean Code","author":"Robert Martin","loanDays":14}'
# HTTP/1.1 201
# Location: http://localhost:8080/api/items/3f2a…
# {"id":"3f2a…","title":"Clean Code","author":"Robert Martin","available":true}

curl -i -X POST http://localhost:8080/api/items -H "Content-Type: application/json" -d '{"title":"","loanDays":500}'
# HTTP/1.1 400   (dữ liệu vi phạm ràng buộc; ở bài 34 bạn sẽ chuẩn hoá nội dung lỗi)
`, { lang: 'bash' }),
        tip('Tài liệu hoá bằng OpenAPI: thư viện <code>springdoc-openapi</code> (của cộng đồng) sinh <code>openapi.json</code> và giao diện Swagger UI từ controller của bạn. Hãy kiểm tra phiên bản tương thích với Boot 4 trước khi dùng.'),
      ],
      summary: [
        '<code>@RestController</code> + mapping + <code>@PathVariable/@RequestParam/@RequestBody</code>; Jackson tự chuyển JSON ⇄ record.',
        '<code>ResponseEntity.created(location)</code> cho POST; <code>@ResponseStatus(NO_CONTENT)</code> cho DELETE.',
        'DTO riêng + Jakarta Validation (<code>@Valid</code>) ở biên; quy tắc nghiệp vụ ở service.',
        'Phân tầng Controller → Service → Repository; controller mỏng.',
      ],
      exercises: [
        { title: 'CRUD cho Item', desc: 'Hoàn thiện <code>ItemController</code>/<code>ItemService</code>/<code>InMemoryItemRepository</code> với đủ GET danh sách (phân trang, <code>query</code>), GET chi tiết, POST, PUT, DELETE. Dùng đúng status code theo bài 27.', hint: 'Phân trang: <code>offset = page * size</code>, tổng số phần tử tính riêng.' },
        { title: 'Validation đầy đủ', desc: 'Viết <code>RegisterMemberRequest</code> với email hợp lệ, tên bắt buộc, địa chỉ lồng nhau. Thử gửi dữ liệu sai và quan sát phản hồi mặc định.', hint: 'Dùng <code>@Valid</code> cả trên field lồng nhau.' },
        { title: 'Endpoint mượn/trả', desc: 'Thêm <code>POST /api/loans</code> (201 + Location) và <code>POST /api/loans/{id}/return</code>. Dùng <code>Clock</code> được tiêm để tính ngày trả và tiền phạt từ <code>LibraryProperties</code>.', hint: 'Lập tức tiêm <code>Clock</code> và <code>LibraryProperties</code> vào <code>LoanService</code>.' },
        { title: 'Không lộ model nội bộ', desc: 'Thêm field nhạy cảm (ví dụ <code>internalNotes</code>) vào <code>Item</code>. Chứng minh rằng nhờ DTO, nó không xuất hiện trong response. Thử sai bằng cách trả thẳng <code>Item</code> và quan sát.', hint: 'Đây là lý do tại sao entity không nên ra thẳng API.' },
      ],
      quiz: [
        { q: 'Vì sao <code>POST</code> tạo mới nên trả <code>201 Created</code> kèm header <code>Location</code>?', options: ['Bắt buộc bởi Spring', 'Báo client biết tài nguyên mới nằm ở URL nào, đúng ngữ nghĩa HTTP', 'Để chạy nhanh hơn', 'Để tránh validation'], answer: 1, explain: '201 + Location là quy ước chuẩn: client có thể GET tài nguyên vừa tạo.' },
        { q: 'Validation <code>@NotBlank</code>/<code>@Email</code> thuộc tầng nào?', options: ['Chỉ ở database', 'Ở biên (DTO/controller) cho hình thức; quy tắc nghiệp vụ nằm ở service', 'Chỉ ở repository', 'Không cần'], answer: 1, explain: 'Kiểm tra hình thức sớm ở biên; quy tắc nghiệp vụ và ràng buộc DB là các lớp bảo vệ riêng.' },
        { q: 'Tại sao không nên trả thẳng entity/model nội bộ từ controller?', options: ['Vì Jackson không đọc được', 'Vì làm lộ cấu trúc/trường nhạy cảm và gắn chặt API với mô hình dữ liệu', 'Vì record bị cấm', 'Vì chậm'], answer: 1, explain: 'DTO tách hợp đồng API khỏi mô hình bên trong và kiểm soát chính xác thứ được công bố.' },
      ],
    },

  });
})();
