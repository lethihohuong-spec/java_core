(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 73 ───────────────────────── */
    73: {
      time: '180 phút', level: 'Chuyên gia',
      goals: [
        'Hiểu microservices là gì, cái giá phải trả, và khi nào KHÔNG nên dùng',
        'Chia dịch vụ theo bounded context, hiểu "database per service" và hệ quả với truy vấn xuyên dịch vụ',
        'Biết Spring Cloud cho Boot 4 gồm gì, và phần nào bạn không cần khi đã có Kubernetes',
        'Dựng API Gateway (WebMVC/WebFlux), xác thực JWT, rate limit; cấu hình tập trung; service discovery và client-side load balancing',
        'Gọi dịch vụ khác an toàn: HTTP service client, timeout, retry, circuit breaker, bulkhead',
      ],
      blocks: [
        h('1. Microservices: định nghĩa và cái giá'),
        p('Theo James Lewis và Martin Fowler (2014): <strong>microservices</strong> là cách phát triển <em>một ứng dụng</em> như một tập các dịch vụ nhỏ, mỗi dịch vụ chạy trong tiến trình riêng, giao tiếp bằng cơ chế nhẹ (thường là HTTP API), xây quanh <em>năng lực nghiệp vụ</em> và triển khai độc lập bằng quy trình tự động. Các đặc điểm họ nêu (nguyên văn tiêu đề trong bài):'),
        ul([
          'Componentization via Services · Organized around Business Capabilities · Products not Projects',
          'Smart endpoints and dumb pipes · Decentralized Governance · <strong>Decentralized Data Management</strong>',
          'Infrastructure Automation · <strong>Design for failure</strong> · Evolutionary Design',
        ]),
        table(['Lợi ích', 'Cái giá (tác giả và các nguồn bài 72 nêu)'], [
          ['Triển khai và mở rộng <em>độc lập</em> từng phần', 'Gọi qua mạng đắt hơn gọi hàm; API phải thô hơn (tránh "chatty"); chuyển hành vi qua ranh giới tiến trình khó hơn'],
          ['Cô lập lỗi, chọn công nghệ riêng', '<strong>Mọi lời gọi dịch vụ đều có thể lỗi</strong> (design for failure): đây là điểm bất lợi so với monolith'],
          ['Nhóm nhỏ làm chủ trọn một dịch vụ', 'Giao dịch phân tán "nổi tiếng là khó": phải chấp nhận nhất quán cuối cùng và thao tác bù (bài 74)'],
          ['Dễ tái cấu trúc bên trong dịch vụ', 'Tái cấu trúc <em>xuyên</em> dịch vụ khó hơn nhiều so với trong monolith; ranh giới sai rất đắt'],
        ]),
        warn('Nhắc lại bài 72: Fowler ("Monolith First") thấy hầu hết hệ thống microservices thành công bắt đầu từ monolith, và microservices dựng từ đầu thường gặp rắc rối; ông tự nhận bằng chứng còn thưa và có ý kiến ngược lại. <strong>Chỉ chuyển sang microservices khi bạn có lý do cụ thể</strong> (mở rộng độc lập, nhịp phát hành riêng, cô lập lỗi, nhiều nhóm) <em>và</em> đã có nền tảng vận hành: CI/CD (bài 66), container/Kubernetes (bài 64–67), quan sát (bài 61–62).'),

        h('2. Chia dịch vụ và dữ liệu'),
        ul([
          '<strong>Chia theo bounded context / năng lực nghiệp vụ</strong> (bài 71), không theo tầng kỹ thuật. Các module ở bài 72 (catalog, members, lending, notification) là ứng viên; không phải module nào cũng đáng thành dịch vụ riêng.',
          '<strong>Database per Service</strong> (Chris Richardson): dữ liệu của mỗi dịch vụ là riêng tư và chỉ truy cập qua API của nó; giao dịch của dịch vụ chỉ động tới CSDL của chính nó. Ba mức cho CSDL quan hệ: <em>private tables</em>, <em>schema per service</em>, <em>database server per service</em>. Hai mức đầu ít tốn kém nhất; schema per service làm quyền sở hữu rõ hơn.',
          '<strong>Phải dựng rào chắn:</strong> mỗi dịch vụ một user CSDL riêng với quyền riêng; nếu không, lập trình viên sẽ bị cám dỗ bỏ qua API và chọc thẳng vào bảng của dịch vụ khác. (Dùng chung một CSDL là anti-pattern "Shared Database".)',
        ]),
        table(['Hệ quả của Database per Service', 'Hướng giải quyết (theo Richardson)'], [
          ['Giao dịch nghiệp vụ trải nhiều dịch vụ không còn là ACID', '<strong>Saga</strong> (bài 74)'],
          ['Truy vấn cần dữ liệu của nhiều dịch vụ (join)', '<strong>API Composition</strong> (một dịch vụ/gateway gọi nhiều dịch vụ rồi ghép) hoặc <strong>CQRS</strong> (view được cập nhật từ sự kiện, bài 74)'],
          ['Quản lý nhiều loại CSDL', 'Chấp nhận phức tạp vận hành; chỉ đa dạng hoá khi có lợi ích thật'],
        ]),

        h('3. Spring Cloud cho Spring Boot 4: bản đồ'),
        warn('<strong>Phiên bản:</strong> trang spring.io của Spring Cloud ghi train <strong>2025.1.x ("Oakwood")</strong> ứng với Spring Boot <strong>4.0.x, 4.1.x (từ 2025.1.2)</strong>; train 2025.0.x ("Northfields", Boot 3.5.x) và 2024.0.x (Boot 3.4.x) đã hết vòng đời. Tiêu đề trang có nhắc "2026.0.0" nhưng bảng không có hàng 2026.0, và tài liệu các dự án riêng (Gateway, Config, Netflix, Commons, Kubernetes, Circuit Breaker) ghi bản <strong>5.1.0</strong> (Gateway: dựng trên Spring Framework 7, Spring Boot 4). Tôi <em>không</em> xác nhận được train nào chứa các module 5.1.x; mẫu quickstart của Config trong tài liệu cũng không nhất quán. <strong>Luôn dùng <code>spring-cloud-dependencies</code> BOM đúng train theo bảng trên spring.io</strong> cho phiên bản Boot của bạn.'),
        code(J`
<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.springframework.cloud</groupId>
      <artifactId>spring-cloud-dependencies</artifactId>
      <version>§{spring-cloud.version}</version>        <!-- ví dụ trên trang spring.io: 2025.1.2 -->
      <type>pom</type>
      <scope>import</scope>
    </dependency>
  </dependencies>
</dependencyManagement>
`, { lang: 'xml' }),
        table(['Thành phần', 'Làm gì', 'Khi đã có Kubernetes?'], [
          ['<strong>Spring Cloud Gateway</strong> (<code>…-server-webmvc</code> / <code>…-server-webflux</code>)', 'Cổng vào duy nhất: định tuyến, lọc, xác thực, rate limit', 'Vẫn hữu ích (hoặc dùng Ingress/Gateway API ở bài 67 nếu nhu cầu đơn giản)'],
          ['<strong>Spring Cloud Config</strong>', 'Máy chủ cấu hình tập trung (git), mã hoá <code>{cipher}</code>', 'Thường <em>thay bằng</em> ConfigMap/Secret + <code>configtree</code> (bài 67)'],
          ['<strong>Eureka</strong> (Spring Cloud Netflix)', 'Service discovery: đăng ký/tra cứu instance', 'Thường <em>không cần</em>: Service + DNS của Kubernetes đã làm việc này'],
          ['<strong>Spring Cloud LoadBalancer</strong> (Commons)', 'Cân bằng tải phía client với <code>DiscoveryClient</code>', 'Thường không cần nếu gọi Service của K8s'],
          ['<strong>Circuit Breaker</strong> (Resilience4j)', 'Ngắt mạch khi dịch vụ đích lỗi', 'Vẫn cần ở tầng ứng dụng (K8s không làm hộ)'],
          ['<strong>Spring Cloud Kubernetes</strong>', 'DiscoveryClient/ConfigMap reload dựa trên API K8s', 'Tài liệu nói nó <em>không bắt buộc</em> để chạy Boot trên K8s'],
        ]),
        note('Tài liệu Spring Cloud Kubernetes viết rằng nó "không phải là yêu cầu" để triển khai ứng dụng Spring Boot lên Kubernetes. Với Kubernetes, discovery và cấu hình thường đã có sẵn ở nền tảng; điều bạn cần thêm chủ yếu là <strong>gateway</strong> (nếu cần) và <strong>khả năng chịu lỗi trong ứng dụng</strong>. Trong danh sách dự án Spring Cloud tôi đọc không thấy Ribbon, Hystrix, Zuul, Sleuth: đó là các thành phần cũ đã được thay thế (suy ra từ việc vắng mặt, không phải thông báo ngừng hỗ trợ chính thức tôi đọc được).'),

        h('4. API Gateway'),
        p('Gateway là <strong>điểm vào duy nhất</strong> cho client bên ngoài: định tuyến tới dịch vụ phía sau, xác thực/giới hạn tốc độ ở biên, và che giấu cấu trúc nội bộ. Có hai biến thể (cùng group <code>org.springframework.cloud</code>):'),
        table(['Biến thể', 'Artifact', 'Chạy trên', 'Tắt bằng'], [
          ['<strong>Server WebMVC</strong>', '<code>spring-cloud-starter-gateway-server-webmvc</code>', 'Servlet (Tomcat/Jetty), xây trên WebMvc.fn; <em>hợp với virtual threads, bài 58</em>', '<code>spring.cloud.gateway.server.webmvc.enabled=false</code>'],
          ['<strong>Server WebFlux</strong>', '<code>spring-cloud-starter-gateway-server-webflux</code>', 'Netty, reactive; "không chạy trong servlet container"', '<code>spring.cloud.gateway.enabled=false</code>'],
        ]),
        ul([
          'Tài liệu chỉ dùng tên mới (<code>…-server-webmvc</code>, <code>…-server-webflux</code>). Artifact cũ <code>spring-cloud-starter-gateway</code> không được nhắc trong các trang tôi đọc: nếu dự án cũ còn dùng, hãy kiểm tra hướng dẫn nâng cấp.',
          '<strong>Chọn biến thể:</strong> nếu cả hệ thống của bạn là Spring MVC + virtual threads, WebMVC gateway giữ mô hình thống nhất; WebFlux phù hợp khi bạn đã reactive hoặc cần tính năng chỉ có ở đó (ví dụ <code>RequestRateLimiter</code> bằng Redis).',
        ]),
        code(J`
# Gateway WebMVC — định tuyến YAML (gateway chỉ nên chứa routing/cross-cutting, KHÔNG chứa nghiệp vụ)
spring:
  application:
    name: api-gateway
  cloud:
    gateway:
      server:
        webmvc:
          routes:
            - id: library-api
              uri: http://library-api:8080            # K8s: tên Service; hoặc lb://library-api khi dùng discovery
              predicates:
                - Path=/api/**
              filters:
                - name: CircuitBreaker
                  args:
                    name: libraryCb
                    fallbackUri: forward:/fallback    # chỉ hỗ trợ forward: theo tài liệu
`, { lang: 'yaml' }),
        code(J`
// Cùng ý bằng Java DSL (route là RouterFunction của WebMvc.fn) — mẫu theo tài liệu
import static org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions.uri;
import static org.springframework.cloud.gateway.server.mvc.handler.GatewayRouterFunctions.route;
import static org.springframework.cloud.gateway.server.mvc.handler.HandlerFunctions.http;

@Bean
RouterFunction<ServerResponse> libraryRoute() {
    return route("library_route")
            .GET("/api/**", http())
            .before(uri("http://library-api:8080"))        // http(String)/http(URI) đã deprecated từ 4.1.7
            .build();
}
`),
        warn('<strong>Prefix thuộc tính của Gateway WebMVC không nhất quán trong tài liệu</strong>: các trang dùng cả <code>spring.cloud.gateway.server.webmvc.routes</code>, <code>spring.cloud.gateway.routes</code> và <code>spring.cloud.gateway.mvc.routes</code>. Tôi dùng <code>server.webmvc</code> (khớp với cờ <code>enabled</code>) nhưng <em>chưa xác nhận đó là dạng chuẩn</em>; cú pháp predicate <code>Path=/api/**</code> cho WebMVC cũng chưa được tôi đối chiếu ở trang predicates của WebMVC (ví dụ dạng viết tắt đã kiểm chứng nằm ở bản WebFlux). Hãy chạy thử và đối chiếu tài liệu phiên bản bạn dùng.'),
        h3('Bảo mật ở biên'),
        code(J`
// Gateway là resource server: xác thực JWT từ Keycloak (bài 47–48), bỏ qua health
@Bean
SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a
            .requestMatchers("/actuator/health/**").permitAll()
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
    return http.build();
}
`),
        ul([
          'Starter: <code>spring-boot-starter-security</code>, <code>spring-boot-starter-oauth2-resource-server</code> (và <code>spring-boot-starter-oauth2-client</code> nếu dùng TokenRelay). Khi có Security trên classpath, mặc định mọi request đều phải xác thực.',
          '<strong>TokenRelay</strong> (filter <code>TokenRelay=</code>, hoặc <code>.filter(tokenRelay())</code> ở WebMVC): chuyển token của người dùng đang đăng nhập tới dịch vụ phía sau. Kho <code>OAuth2AuthorizedClient</code> mặc định nằm trong bộ nhớ: <em>production phải cấp kho riêng</em> (tài liệu).',
          '<strong>Rate limiting:</strong> WebMVC dùng Bucket4j (cần bean <code>AsyncProxyManager&lt;String&gt;</code>, trả 429 mặc định); khoá giới hạn cấu hình qua Java DSL. WebFlux có <code>RequestRateLimiter</code> bằng Redis (<code>replenishRate</code>, <code>burstCapacity</code>, <code>requestedTokens</code>); <em>không cấu hình được bằng cú pháp viết tắt</em>, phải dùng <code>name:</code> + <code>args:</code>; khoá rỗng bị từ chối mặc định.',
          '<strong>Phòng thủ chiều sâu:</strong> gateway xác thực, nhưng <em>mỗi dịch vụ phía sau vẫn nên kiểm tra token/quyền</em> (bài 47): đừng coi mạng nội bộ là an toàn tuyệt đối.',
          'Đừng nhét nghiệp vụ vào gateway: nó dễ thành "monolith thứ hai". Gateway chỉ làm định tuyến và các mối quan tâm xuyên suốt (xác thực, giới hạn, CORS, correlation id, log truy cập).',
        ]),
        note('<strong>BFF (Backend For Frontend):</strong> khi web và mobile cần dữ liệu khác nhau, thay vì một gateway chung phình to, có thể có một gateway/dịch vụ mỏng riêng cho mỗi loại client, thực hiện API Composition cho client đó. Đây là mẫu kiến trúc phổ biến, không phải tính năng riêng của Spring Cloud.'),

        h('5. Service discovery và cân bằng tải'),
        ul([
          '<strong>Trên Kubernetes:</strong> mỗi dịch vụ có <code>Service</code> với tên DNS ổn định (<code>http://catalog:8080</code>) và kube-proxy cân bằng tải. Cách đơn giản nhất: gọi tên Service, không cần Eureka.',
          '<strong>Ngoài Kubernetes (VM, Docker thuần):</strong> cần một registry: <strong>Eureka</strong> là lựa chọn của Spring Cloud Netflix (các trang tôi đọc không có thông báo ngừng hỗ trợ; dự án vẫn phát hành 5.1.0; phạm vi chỉ còn Eureka discovery), hoặc Consul/…',
        ]),
        code(J`
// Eureka Server (một ứng dụng riêng)  — spring-cloud-starter-netflix-eureka-server
@SpringBootApplication
@EnableEurekaServer
class DiscoveryServerApplication { }
`),
        code(J`
# Eureka Server — application.yml
server:
  port: 8761
eureka:
  instance:
    hostname: localhost
  client:
    registerWithEureka: false
    fetchRegistry: false
    serviceUrl:
      defaultZone: "http://§{eureka.instance.hostname}:§{server.port}/eureka/"

# Eureka Client (mỗi dịch vụ) — spring-cloud-starter-netflix-eureka-client
spring:
  application:
    name: catalog
eureka:
  client:
    serviceUrl:
      defaultZone: http://localhost:8761/eureka/      # "defaultZone" phân biệt hoa thường, camelCase
`, { lang: 'yaml' }),
        ul([
          '<strong>Boot 4:</strong> HTTP layer của Eureka client cần <code>spring-boot-restclient</code> hoặc <code>spring-boot-webclient</code> trên classpath; Jersey là tuỳ chọn (<code>eureka.client.jersey.enabled=false</code>). <strong>Eureka Server không hỗ trợ AOT/native image</strong> (bài 68). Nếu thêm Spring Security cho server, bỏ CSRF cho <code>/eureka/**</code>.',
          '<strong>Registry là hệ thống cần HA:</strong> chạy nhiều peer; client giữ bản sao cục bộ nên chịu được registry chết một lúc nhưng có thể thấy danh sách cũ.',
          '<code>@EnableDiscoveryClient</code> không còn bắt buộc: chỉ cần có implementation <code>DiscoveryClient</code> trên classpath.',
        ]),
        code(J`
// Cân bằng tải phía client: Spring Cloud LoadBalancer (spring-cloud-starter-loadbalancer)
@Configuration
class HttpClientConfig {

    @Bean
    @LoadBalanced                                   // "stores" (tên dịch vụ) được phân giải qua DiscoveryClient, round-robin mặc định
    RestClient.Builder restClientBuilder() {
        return RestClient.builder();
    }
}

@Service
class CatalogGateway {
    private final RestClient rest;
    CatalogGateway(RestClient.Builder builder) { this.rest = builder.baseUrl("http://catalog").build(); }

    BookSummary find(String isbn) {
        return rest.get().uri("/api/books/{isbn}", isbn).retrieve().body(BookSummary.class);
    }
}
`),
        note('Theo Commons, <code>RestTemplate</code> không còn được tự động tạo bởi auto-configuration; <code>@LoadBalanced</code> áp dụng được cho <code>RestClient.Builder</code>, <code>RestTemplate</code> và <code>WebClient.Builder</code>. Mặc định LoadBalancer có cache danh sách instance (TTL 35 s, dung lượng 256 theo tài liệu).'),

        h('6. Cấu hình tập trung'),
        ul([
          '<strong>Spring Cloud Config Server</strong> (<code>spring-cloud-config-server</code> + <code>@EnableConfigServer</code>, <code>spring.cloud.config.server.git.uri</code>) phục vụ cấu hình từ kho git. <strong>Client</strong> (<code>spring-cloud-starter-config</code>) nhập bằng <code>spring.config.import=optional:configserver:http://config:8888</code>; <em>bỏ <code>optional:</code> nghĩa là khởi động thất bại nếu server không với tới</em> (fail-fast). Không cần file bootstrap như trước.',
          '<strong>Retry của client (từ 5.1):</strong> không còn dùng Spring Retry; bật <code>spring.cloud.config.retry.enabled=true</code> cùng <code>fail-fast=true</code>; mặc định 6 lần, khoảng chờ đầu 1000 ms, hệ số 1,1.',
          '<strong>Mã hoá:</strong> server giải mã giá trị bắt đầu bằng <code>{cipher}</code> trước khi gửi cho client; không bọc trong dấu nháy ở file <code>.properties</code>. Giá trị không giải mã được hiện thành <code>invalid.&lt;khoá&gt;</code> = <code>&lt;n/a&gt;</code>.',
          '<strong>Client Config hỗ trợ AOT/native</strong> (từ 4.0), nhưng <em>refresh scope không hỗ trợ trong native image</em>: đặt <code>spring.cloud.refresh.enabled=false</code>.',
          '<strong>Thực tế:</strong> trên Kubernetes, ConfigMap/Secret + <code>configtree</code> (bài 67) + GitOps (bài 66) thường thay thế Config Server mà ít thành phần vận hành hơn. Config Server hợp lý khi bạn không có K8s hoặc cần cấu hình theo kho git chung nhiều ứng dụng. Phần quản lý khoá mã hoá và refresh (<code>@RefreshScope</code>, <code>/actuator/refresh</code>) tôi chưa đọc ở tài liệu: tự kiểm chứng.',
        ]),

        h('7. Gọi dịch vụ khác an toàn'),
        p('Sai lầm kinh điển: coi gọi mạng như gọi hàm. Mỗi lời gọi có thể <em>chậm, lỗi, hoặc không bao giờ trả lời</em>. Một dịch vụ chậm có thể kéo sập cả chuỗi (cạn luồng, cạn pool). Các lớp phòng thủ:'),
        table(['Lớp', 'Nghĩa', 'Công cụ'], [
          ['<strong>Timeout</strong> (bắt buộc)', 'Luôn đặt timeout kết nối và đọc; không có timeout = chờ vô hạn', 'Cấu hình client HTTP (bài 49, 58); đặt timeout nhỏ hơn timeout của người gọi mình'],
          ['<strong>Retry</strong>', 'Thử lại lỗi tạm thời, có <em>backoff + jitter</em>', '<code>@Retryable</code>, <code>RetryTemplate</code> (Spring Framework 7)'],
          ['<strong>Circuit breaker</strong>', 'Sau nhiều lỗi, ngừng gọi một lúc (fail-fast) để dịch vụ đích hồi phục', 'Spring Cloud Circuit Breaker + Resilience4j'],
          ['<strong>Bulkhead</strong>', 'Giới hạn số lời gọi đồng thời tới một đích để một đích chậm không nuốt hết luồng', '<code>@ConcurrencyLimit</code> (Spring Framework 7), Resilience4j bulkhead'],
          ['<strong>Fallback</strong>', 'Phương án thay thế (cache, giá trị mặc định, thông báo thân thiện)', 'Trong mã gọi/circuit breaker'],
        ]),
        code(J`
// Spring Framework 7: khả năng chịu lỗi tích hợp sẵn (không cần Spring Cloud)
@Configuration
@EnableResilientMethods                              // bật @Retryable và @ConcurrencyLimit
class ResilienceConfig { }

@Service
class IsbnLookupClient {

    private final IsbnClient isbnClient;             // HTTP service client (bên dưới)
    IsbnLookupClient(IsbnClient isbnClient) { this.isbnClient = isbnClient; }

    @Retryable(includes = ResourceAccessException.class,    // chỉ thử lại lỗi mạng
               maxRetries = 3, delay = 200, jitter = 50, multiplier = 2, maxDelay = 2000)
    @ConcurrencyLimit(20)                                   // tối đa 20 lời gọi đồng thời (bulkhead)
    IsbnInfo lookup(String isbn) {
        return isbnClient.find(isbn);
    }
}
`),
        warn('<strong>Chỉ retry thao tác idempotent</strong> (GET, PUT, DELETE theo thiết kế; POST chỉ khi có idempotency key, bài 75). Retry thao tác không idempotent ("trừ tiền") gây tác dụng kép. Retry cũng có thể <em>khuếch đại</em> sự cố: 3 tầng dịch vụ × 3 lần thử = 27 lời gọi tới đáy. Hãy retry ở <em>một</em> tầng và dùng circuit breaker để chặn bão retry. Các thuộc tính của <code>@Retryable</code> và <code>@ConcurrencyLimit</code> ở trên lấy từ bản tóm tắt tài liệu Spring Framework 7 (trang bị cắt khi tôi đọc): kiểm tra tên thuộc tính trong Javadoc phiên bản bạn dùng. <code>RetryTemplate</code> có sẵn trong core (<code>retryTemplate.invoke(...)</code> giữ nguyên exception gốc; <code>execute(...)</code> bọc trong <code>RetryException</code>).'),
        code(J`
// HTTP service client khai báo (Spring Framework 7): interface + proxy
@HttpExchange("/api/books")
interface CatalogClient {
    @GetExchange("/{isbn}")
    BookSummary find(@PathVariable String isbn);
}

@Configuration
@ImportHttpServices(group = "catalog", types = CatalogClient.class)
class ClientsConfig { }
`),
        code(J`
# Boot cấu hình client theo nhóm; "base-url" là thuộc tính tôi đã xác nhận (tên các thuộc tính timeout: tự kiểm tra)
spring.http.serviceclient.catalog.base-url=http://catalog:8080
`, { lang: 'properties' }),
        ul([
          'Với Spring Cloud, load balancing cho HTTP service client được cấu hình tự động qua configurer khi <code>base-url</code> rỗng hoặc dùng scheme <code>lb</code> (theo bản tóm tắt tài liệu, [chưa xác minh chi tiết]).',
          '<strong>Circuit breaker</strong>: <code>spring-cloud-starter-circuitbreaker-resilience4j</code> (blocking) hoặc <code>…-reactor-resilience4j</code> (reactive); API <code>CircuitBreakerFactory.create("catalog").run(supplier, fallback)</code> nằm ở Commons. Tài liệu Gateway MVC nhắc starter reactor-resilience4j cho filter CircuitBreaker, điều tôi thấy lạ cho servlet gateway: chưa xác nhận cái nào MVC thực sự cần.',
          '<strong>Truyền ngữ cảnh:</strong> trace id (Micrometer, bài 61: <code>RestClient.Builder</code> do Boot cấu hình sẽ tự gắn), token người dùng hoặc client-credentials (bài 47–48), correlation id trong log (bài 62).',
        ]),
        h('8. Kiểm thử và vận hành microservices'),
        ul([
          '<strong>Contract test</strong> (Pact, bài 60) giữ cho consumer và provider không phá nhau mà không phải dựng cả hệ thống; <strong>Testcontainers</strong> (bài 46) cho tích hợp từng dịch vụ.',
          '<strong>Kiểm thử hỗn loạn nhẹ:</strong> tắt một dịch vụ, làm chậm mạng, xem timeout/circuit breaker/fallback có hoạt động thật không (dự án giai đoạn này có bài tập này).',
          '<strong>Khả năng quan sát là điều kiện sống còn</strong> (bài 61–62): tracing phân tán để lần theo một yêu cầu qua nhiều dịch vụ, metric RED mỗi dịch vụ, log có traceId.',
          '<strong>Phiên bản hoá API</strong>: không phá consumer đang chạy; thêm trường tuỳ chọn thay vì đổi nghĩa; hỗ trợ song song hai phiên bản trong thời gian chuyển tiếp.',
        ]),
      ],
      summary: [
        'Microservices: dịch vụ nhỏ, độc lập, quanh năng lực nghiệp vụ; đổi lại là chi phí phân tán (lỗi mạng, không ACID, vận hành). Fowler khuyên monolith trước; chỉ tách khi có lý do cụ thể.',
        'Chia theo bounded context; database per service (có rào chắn quyền); truy vấn xuyên dịch vụ dùng API Composition hoặc CQRS; giao dịch xuyên dịch vụ dùng Saga.',
        'Spring Cloud cho Boot 4 (train 2025.1.x theo spring.io; module 5.1.x): Gateway (WebMVC/WebFlux), Config, Eureka, LoadBalancer, Circuit Breaker; trên Kubernetes thường bỏ Eureka/Config Server, giữ gateway và khả năng chịu lỗi.',
        'Gateway: định tuyến + JWT + rate limit + circuit breaker; không chứa nghiệp vụ; dịch vụ phía sau vẫn kiểm tra quyền. Tên thuộc tính WebMVC chưa nhất quán trong docs: kiểm chứng.',
        'Gọi dịch vụ an toàn: timeout bắt buộc, retry có backoff/jitter chỉ cho thao tác idempotent, circuit breaker, bulkhead, fallback; HTTP service client + <code>@Retryable</code>/<code>@ConcurrencyLimit</code> của Spring Framework 7.',
      ],
      exercises: [
        { title: 'Tách một dịch vụ', desc: 'Chọn một module từ bài 72 (gợi ý: notification hoặc isbn-service) và tách thành ứng dụng Spring Boot riêng với CSDL/schema và user riêng. Monolith gọi nó qua HTTP service client với <code>base-url</code> cấu hình được. Chạy cả hai bằng Compose.', hint: 'Giữ nguyên hợp đồng dữ liệu (ID thay vì object) để chuyển dễ.' },
        { title: 'Gateway', desc: 'Dựng gateway WebMVC với hai route (library-api, notification), JWT từ Keycloak, route <code>/actuator/health</code> mở, và giới hạn tốc độ. Kiểm tra: gọi không token thì 401; vượt giới hạn thì 429.', hint: 'Đối chiếu prefix thuộc tính của tài liệu phiên bản bạn dùng; thử cả cách YAML và Java DSL.' },
        { title: 'Timeout, retry, circuit breaker', desc: 'Cho dịch vụ đích chậm (sleep 10 s) hoặc lỗi 50%. Quan sát hệ quả không có timeout; thêm timeout, retry có backoff, circuit breaker và bulkhead; đo số luồng bị chiếm và tỷ lệ lỗi phía người dùng trước/sau.', hint: 'Dùng <code>hey</code> hoặc <code>k6</code> để tạo tải (bài 63, 64).' },
        { title: 'Bão retry', desc: 'Dựng chuỗi A → B → C, mỗi tầng retry 3 lần; cho C lỗi và đếm số lời gọi tới C. Sau đó chỉ retry ở một tầng và thêm circuit breaker; đo lại.', hint: 'Số lời gọi tới C nhân lên theo từng tầng.' },
        { title: 'Có cần Spring Cloud không?', desc: 'Với Library trên Kubernetes (bài 67), lập bảng: thành phần Spring Cloud nào bạn bỏ (Eureka? Config Server?), thành phần nào giữ (Gateway? Circuit Breaker?), và lý do. Viết thành ADR.', hint: 'Mỗi thành phần Spring Cloud bạn không chạy là một thứ ít phải vận hành.' },
      ],
      quiz: [
        { q: 'Theo Richardson, hệ quả trực tiếp của "Database per Service" đối với truy vấn join nhiều dịch vụ?', options: ['Không còn gì thay đổi', 'Không join được ở CSDL; phải dùng API Composition hoặc CQRS (view cập nhật từ sự kiện)', 'Phải dùng chung một CSDL', 'Phải dùng 2PC'], answer: 1, explain: 'Dữ liệu riêng tư theo dịch vụ nên truy vấn xuyên dịch vụ cần cơ chế khác.' },
        { q: 'Vì sao chỉ nên retry thao tác idempotent?', options: ['Vì chậm', 'Retry thao tác không idempotent (ví dụ trừ tiền) có thể gây tác dụng kép khi lần thử trước thực ra đã thành công', 'Vì Spring cấm', 'Vì cần HTTPS'], answer: 1, explain: 'Lỗi timeout không cho biết yêu cầu đã được xử lý hay chưa.' },
        { q: 'Trên Kubernetes, thành phần nào của Spring Cloud thường KHÔNG cần?', options: ['Circuit breaker', 'Eureka (đã có Service + DNS) và thường cả Config Server (đã có ConfigMap/Secret)', 'Mọi thứ', 'Gateway luôn không cần'], answer: 1, explain: 'Nền tảng đã cung cấp discovery/cấu hình; khả năng chịu lỗi trong ứng dụng thì vẫn cần.' },
        { q: 'Vì sao gateway xác thực JWT rồi nhưng dịch vụ phía sau vẫn nên kiểm tra quyền?', options: ['Để chậm hơn', 'Phòng thủ chiều sâu: mạng nội bộ không tuyệt đối an toàn, và gateway có thể bị bỏ qua hoặc cấu hình sai', 'Không cần', 'Vì Keycloak yêu cầu'], answer: 1, explain: 'Mỗi lớp nên tự bảo vệ, không giả định lớp trước làm đủ.' },
      ],
    },

    /* ───────────────────────── BÀI 74 ───────────────────────── */
    74: {
      time: '200 phút', level: 'Chuyên gia',
      goals: [
        'Hiểu vì sao giao dịch phân tán (2PC) không phải lựa chọn và Saga giải quyết điều gì',
        'Thiết kế Saga bằng choreography và orchestration cho luồng mượn sách, kể cả thao tác bù và "semantic lock"',
        'Cài đặt Transactional Outbox (polling hoặc Debezium) và Idempotent Consumer đúng cách',
        'Hiểu CQRS, event sourcing: lợi ích, cái giá, và vì sao nhiều hệ thống không nên dùng',
        'Thiết kế sự kiện: ordering, versioning, trùng lặp, hàng đợi lỗi',
      ],
      blocks: [
        h('1. Vấn đề: cập nhật nhiều dịch vụ mà không có giao dịch chung'),
        p('Khi mỗi dịch vụ có CSDL riêng (bài 73), nghiệp vụ "mượn sách" chạm tới Lending (tạo khoản mượn), Catalog (giữ một bản sao) và Members (kiểm tra hạn mức). Không có giao dịch ACID chung. Richardson nêu rõ: <strong>2PC không phải lựa chọn</strong> (CSDL hoặc broker có thể không hỗ trợ, và nó gắn chặt dịch vụ với cả hai). Hai mẫu giải quyết hai nửa vấn đề:'),
        table(['Vấn đề', 'Mẫu'], [
          ['Nghiệp vụ trải nhiều dịch vụ, mỗi bước là giao dịch cục bộ; nếu một bước thất bại thì phải hoàn tác các bước trước', '<strong>Saga</strong>'],
          ['Một dịch vụ phải <em>vừa cập nhật CSDL vừa phát sự kiện</em> một cách nguyên tử (không có 2PC)', '<strong>Transactional Outbox</strong> (hoặc Event Sourcing)'],
          ['Broker có thể giao một bản tin nhiều lần', '<strong>Idempotent Consumer</strong>'],
          ['Truy vấn cần dữ liệu từ nhiều dịch vụ', '<strong>CQRS</strong> (view cập nhật từ sự kiện) hoặc API Composition'],
        ]),

        h('2. Saga'),
        p('<strong>Saga</strong> là một chuỗi giao dịch cục bộ được điều phối đáng tin cậy. Cơ chế điều phối (thường dùng nhắn tin bất đồng bộ) bảo đảm saga kết thúc: hoặc mọi bước hoàn tất, hoặc khi một giao dịch cục bộ thất bại vì quy tắc nghiệp vụ thì các <strong>giao dịch bù (compensating transaction)</strong> hoàn tác các bước đã làm.'),
        h3('Hai cách điều phối (theo Richardson)'),
        table(['', 'Choreography', 'Orchestration'], [
          ['Cách làm', 'Mỗi giao dịch cục bộ phát <em>sự kiện miền</em> kích hoạt giao dịch cục bộ ở dịch vụ khác', 'Một <em>orchestrator</em> bảo từng dịch vụ làm giao dịch cục bộ nào (gửi lệnh, nhận trả lời)'],
          ['Ưu', 'Đơn giản khi ít bước; không có điểm điều phối trung tâm; lỏng lẻo', 'Luồng tường minh ở một chỗ; dễ hiểu, dễ thêm bước, dễ theo dõi trạng thái'],
          ['Nhược', 'Luồng nằm rải rác trong nhiều dịch vụ: khó nhìn tổng thể, dễ vòng phụ thuộc theo sự kiện', 'Orchestrator là một thành phần nữa; có nguy cơ biến thành nơi chứa mọi logic'],
          ['Hợp với', '2–3 bước', 'Nhiều bước, có nhánh rẽ'],
        ]),
        h3('Ví dụ: mượn sách xuyên dịch vụ (choreography)'),
        code(J`
 Lending                       Catalog                        Members
   │ POST /loans                  │                              │
   │ tạo Loan(PENDING)  ─ outbox ─┼─ LoanRequested ─────────────►│  (chưa dùng ở bản này)
   │      │                       │                              │
   │      └──── LoanRequested ───►│ giữ 1 bản sao                │
   │                              │  ├─ ok  ─► CopyReserved ────►│ kiểm tra hạn mức
   │                              │  └─ hết ─► CopyUnavailable   │  ├─ ok  ─► BorrowerApproved
   │◄──────── CopyUnavailable ────┘                              │  └─ quá ─► BorrowerRejected
   │◄───────────────────────────────── BorrowerApproved ─────────┘
   │ Loan → ACTIVE (BookBorrowed)
   │◄───────────────────────────────── BorrowerRejected
   │ Loan → REJECTED, phát LoanRejected ──► Catalog: THẢ bản sao đã giữ   ← GIAO DỊCH BÙ
`, { lang: 'text', title: 'Luồng sự kiện của saga (rút gọn)' }),
        ul([
          '<strong>Mỗi bước là một giao dịch cục bộ</strong> kèm việc ghi sự kiện bằng Outbox (mục 3). <strong>Bước bù</strong> là hành vi nghiệp vụ thật ("thả bản sao"), không phải rollback kỹ thuật.',
          '<strong>Cái giá (Richardson):</strong> <em>không có rollback tự động</em>: bạn phải thiết kế và kiểm thử từng giao dịch bù; và <em>thiếu cô lập (chữ I trong ACID)</em>: các saga/giao dịch đồng thời có thể gây dị thường dữ liệu, thường phải dùng "countermeasure" (kỹ thuật thiết kế để cô lập). Trang tài liệu chỉ nói cần chọn cẩn thận và dẫn tới sách của ông (Microservices Patterns, chương 4, mục 4.3).',
          '<strong>Semantic lock</strong>: ví dụ trên dùng trạng thái <code>PENDING</code> cho <code>Loan</code> để các tác vụ khác biết khoản mượn đang dở và không xử lý như đã xong. Đây là một countermeasure trong sách đó; tôi nhớ nó (cùng các kỹ thuật khác như commutative updates, pessimistic view, reread value) từ kiến thức chung, <em>chưa kiểm chứng trên trang web trong phiên này</em>: hãy đọc chương 4 để chọn đúng.',
          '<strong>Bù không phải lúc nào cũng được:</strong> "gửi email" không thu hồi được. Sắp xếp các bước: đặt những bước <em>khó bù hoặc không bù được</em> ở <strong>cuối</strong> saga, những bước dễ bị từ chối ở đầu.',
        ]),
        h3('Orchestration: trạng thái saga là dữ liệu'),
        code(J`
// Lending giữ orchestrator của saga "mượn sách" như một state machine lưu trong DB
public enum BorrowSagaState { STARTED, COPY_RESERVED, COMPLETED, REJECTED, COMPENSATING_RELEASE_COPY, FAILED }

@Entity
class BorrowSaga {
    @Id UUID id;                    // = loanId
    @Enumerated(EnumType.STRING) BorrowSagaState state;
    Instant updatedAt;
    int attempts;
    // Quy tắc: mỗi tin trả lời (CopyReserved, BorrowerRejected, ...) chuyển trạng thái và quyết định lệnh tiếp theo.
}
`),
        table(['Trạng thái hiện tại', 'Nhận', 'Hành động → trạng thái mới'], [
          ['<code>STARTED</code>', '<code>CopyReserved</code>', 'Gửi lệnh <code>CheckBorrower</code> → <code>COPY_RESERVED</code>'],
          ['<code>STARTED</code>', '<code>CopyUnavailable</code>', 'Loan REJECTED → <code>REJECTED</code>'],
          ['<code>COPY_RESERVED</code>', '<code>BorrowerApproved</code>', 'Loan ACTIVE, phát <code>BookBorrowed</code> → <code>COMPLETED</code>'],
          ['<code>COPY_RESERVED</code>', '<code>BorrowerRejected</code>', 'Gửi lệnh <code>ReleaseCopy</code> (bù) → <code>COMPENSATING_RELEASE_COPY</code>'],
          ['<code>COMPENSATING_RELEASE_COPY</code>', '<code>CopyReleased</code>', 'Loan REJECTED → <code>REJECTED</code>'],
          ['(bất kỳ)', 'quá hạn chờ', 'Gửi lại lệnh (idempotent!), sau N lần → <code>FAILED</code> + cảnh báo thủ công'],
        ]),
        warn('<strong>Mọi lệnh và sự kiện của saga phải idempotent</strong> (mục 4): broker có thể giao lại, orchestrator có thể gửi lại sau khi quá hạn. Và <strong>phải có xử lý saga kẹt</strong> (timeout, gửi lại, trạng thái <code>FAILED</code> cần can thiệp người): saga không tự "biến mất" khi một dịch vụ chết.'),
        h3('Client hỏi kết quả thế nào?'),
        p('Client gọi <code>POST /loans</code> đồng bộ nhưng saga chạy bất đồng bộ. Richardson nêu ba cách:'),
        ol([
          'Trả lời khi saga hoàn tất (nhận <code>LoanApproved</code>/<code>LoanRejected</code>): đơn giản nhưng giữ kết nối lâu.',
          'Trả ngay <code>loanId</code> với <strong>202 Accepted</strong>, client <strong>poll</strong> <code>GET /loans/{id}</code> (thấy <code>PENDING</code> → <code>ACTIVE</code>/<code>REJECTED</code>).',
          'Trả ngay <code>loanId</code>, sau đó <strong>đẩy sự kiện</strong> khi xong (WebSocket, SSE, webhook).',
        ]),

        h('3. Transactional Outbox'),
        p('<strong>Vấn đề:</strong> dịch vụ phải cập nhật CSDL <em>và</em> gửi bản tin tới broker, nguyên tử. Richardson chỉ ra các cách ngây thơ đều hỏng: gửi <em>giữa</em> giao dịch thì có thể giao dịch không commit; gửi <em>sau</em> commit thì có thể sập trước khi gửi; và 2PC không khả thi. <strong>Giải pháp:</strong> trước tiên lưu bản tin vào CSDL <em>trong cùng giao dịch</em> cập nhật thực thể nghiệp vụ; một tiến trình riêng (<em>message relay</em>) sau đó gửi chúng tới broker. Với CSDL quan hệ, outbox là một bảng.'),
        table(['Lợi ích', 'Cái giá'], [
          ['Không cần 2PC', 'Có thể <strong>gửi trùng</strong>: relay có thể sập sau khi gửi, trước khi ghi nhận đã gửi, rồi gửi lại khi khởi động lại. Consumer phải idempotent'],
          ['Bản tin được gửi <em>khi và chỉ khi</em> giao dịch commit', 'Dễ sai nếu lập trình viên quên ghi outbox khi cập nhật (hãy gói trong một chỗ, ví dụ lớp phát sự kiện duy nhất)'],
          ['Giữ đúng thứ tự mà ứng dụng tạo ra', 'Thêm một thành phần (relay) cần vận hành và giám sát'],
        ]),
        code(J`
-- Bảng outbox (Flyway, bài 45). Tên cột theo mặc định của Debezium Outbox Event Router
CREATE TABLE outbox (
    id            UUID         PRIMARY KEY,
    aggregatetype VARCHAR(255) NOT NULL,        -- quyết định chủ đề (topic): outbox.event.<aggregatetype>
    aggregateid   VARCHAR(255) NOT NULL,        -- thành khoá bản tin Kafka: giữ thứ tự trong partition
    type          VARCHAR(255) NOT NULL,        -- ví dụ LoanRequested
    payload       JSONB        NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
`, { lang: 'sql' }),
        code(J`
// Ghi nghiệp vụ + outbox TRONG CÙNG giao dịch
@Service
class LoanRequestService {

    private final LoanRepository loans;
    private final JdbcClient jdbc;
    private final ObjectMapper json;

    @Transactional
    public LoanId request(MemberId member, Isbn isbn) {
        Loan loan = Loan.pending(member, isbn);                     // trạng thái PENDING (semantic lock)
        loans.save(loan);
        jdbc.sql("""
                INSERT INTO outbox (id, aggregatetype, aggregateid, type, payload)
                VALUES (:id, 'loan', :aggregateId, 'LoanRequested', CAST(:payload AS jsonb))
                """)
            .param("id", UUID.randomUUID())
            .param("aggregateId", loan.id().value().toString())
            .param("payload", json.writeValueAsString(new LoanRequested(loan.id(), member, isbn)))
            .update();
        return loan.id();
    }
}
`),
        h3('Hai cách làm relay'),
        table(['', 'Polling Publisher', 'Transaction Log Tailing (CDC)'], [
          ['Cách làm', 'Định kỳ truy vấn bảng outbox rồi gửi', 'Theo dõi log giao dịch của CSDL (MySQL binlog, Postgres WAL, DynamoDB streams) và gửi mỗi dòng mới chèn vào outbox'],
          ['Ưu', 'Chạy với mọi CSDL SQL; dễ tự viết', 'Chính xác, không truy vấn lặp; độ trễ thấp'],
          ['Nhược', 'Khó phát đúng thứ tự (nhất là nhiều instance); truy vấn lặp; một số CSDL NoSQL không hỗ trợ', 'Giải pháp phụ thuộc CSDL; còn tương đối ít phổ biến; vẫn khó tránh gửi trùng'],
          ['Công cụ', 'Tự viết, Namastack Outbox, JobRunr (Modulith 2.1+)', '<strong>Debezium</strong> (Kafka Connect)'],
        ]),
        code(J`
// Polling relay tự viết — tối giản, chỉ để HIỂU cơ chế (production: dùng thư viện hoặc Debezium)
@Component
class OutboxRelay {

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;

    @Scheduled(fixedDelay = 500)
    @Transactional
    void relay() {
        var rows = jdbc.sql("""
                SELECT id, aggregatetype, aggregateid, type, payload::text AS payload
                FROM outbox
                ORDER BY created_at, id
                LIMIT 100
                FOR UPDATE SKIP LOCKED
                """).query(OutboxRow.class).list();

        for (OutboxRow row : rows) {
            kafka.send("outbox.event." + row.aggregatetype(), row.aggregateid(), row.payload())   // khoá = aggregateid
                 .join();                                                                          // chờ broker xác nhận
            jdbc.sql("DELETE FROM outbox WHERE id = :id").param("id", row.id()).update();
        }
    }
}
`),
        ul([
          '<strong>Có thể trùng:</strong> nếu <code>send</code> thành công nhưng <code>DELETE</code>/commit thất bại, dòng vẫn còn và sẽ được gửi lại. Đó là hành vi <em>at-least-once</em> mà Richardson mô tả; vì vậy consumer idempotent (mục 4) là bắt buộc.',
          '<strong>Thứ tự:</strong> <code>FOR UPDATE SKIP LOCKED</code> cho phép nhiều instance cùng chạy nhưng <em>có thể phá thứ tự</em> giữa các batch (Richardson: thứ tự là điểm khó của polling publisher). Chạy một relay duy nhất (hoặc phân vùng theo khoá) nếu thứ tự quan trọng. Dùng <code>aggregateid</code> làm khoá bản tin để các sự kiện cùng aggregate vào cùng partition (Debezium cũng nhấn mạnh khoá này để giữ thứ tự trong partition).',
          'Gọi Kafka khi đang giữ khoá dòng DB giữ giao dịch lâu nếu broker chậm; ở production hãy đặt timeout và batch nhỏ. Cách tự viết chỉ mang tính minh hoạ.',
          '<code>FOR UPDATE SKIP LOCKED</code> là cú pháp PostgreSQL tôi viết theo hiểu biết chung (không từ tài liệu đã đọc); hãy kiểm tra với CSDL của bạn.',
        ]),
        h3('Debezium Outbox Event Router'),
        p('Với CDC, bạn không viết relay: Debezium connector đọc log, và <strong>Outbox Event Router</strong> (một SMT) biến mỗi dòng chèn vào bảng outbox thành bản tin Kafka. Theo tài liệu Debezium:'),
        ul([
          '<strong>Topic</strong> = <code>outbox.event.&lt;aggregatetype&gt;</code> (mặc định); <strong>khoá bản tin</strong> = <code>aggregateid</code>; <strong>giá trị</strong> = <code>payload</code>; <strong>header</strong> chứa <code>id</code> của sự kiện (có thể dùng để loại trùng).',
          'Bảng mặc định có các cột <code>id</code> (uuid), <code>aggregatetype</code>, <code>aggregateid</code>, <code>type</code>, <code>payload</code> (jsonb nếu payload JSON). Có thể thêm cột phụ vào header/envelope/partition qua <code>table.fields.additional.placement</code> (cú pháp <code>cột:vị-trí:bí-danh</code>).',
          'Cấu hình tối thiểu: <code>transforms=outbox</code> và <code>transforms.outbox.type=io.debezium.transforms.outbox.EventRouter</code>; <code>table.expand.json.payload=true</code> với <code>JsonConverter</code> để payload là JSON thật.',
          '<strong>Outbox được kỳ vọng chỉ INSERT</strong> (như hàng đợi): <code>DELETE</code> tự bị lọc; <code>UPDATE</code> mặc định chỉ cảnh báo (<code>table.op.invalid.behavior=warn</code>). Vì vậy với Debezium <em>đừng đánh dấu "đã gửi" bằng UPDATE</em>; xoá định kỳ các dòng cũ.',
          'Hãy áp SMT có chọn lọc (predicate hoặc <code>route.topic.regex</code>) để nó không xử lý thông điệp heartbeat/schema-change; không dùng được với connector MongoDB (có router riêng).',
          'Tài liệu <em>không</em> thảo luận trùng lặp ngoài việc nói header <code>id</code> dùng để loại trùng: <strong>idempotency vẫn là việc của consumer</strong>.',
        ]),
        h3('Outbox trong Spring Modulith'),
        p('Bài 72: <code>@Externalized</code> mặc định (listener giao dịch + Event Publication Registry) là giải pháp thực dụng nhưng, theo chính tài liệu, thiếu các tính năng của outbox thực thụ. Từ Modulith 2.1 có thể đặt <code>spring.modulith.events.externalization.mode=outbox</code> kèm <code>spring-modulith-starter-namastack</code> (chỉ CSDL quan hệ) hoặc <code>spring-modulith-starter-jobrunr</code>. Cùng một kết luận: <strong>vẫn là at-least-once, consumer vẫn phải idempotent</strong>.'),
        note('<strong>Kafka transactions không thay được Outbox.</strong> Tài liệu Spring for Apache Kafka: với giao dịch chỉ-producer (giao dịch CSDL + gửi Kafka), giao dịch CSDL commit <em>trước</em>, rồi mới tới giao dịch Kafka; nếu commit Kafka thứ cấp thất bại sau khi CSDL đã commit, exception ném cho người gọi và ứng dụng phải tự bù. Đây không phải commit nguyên tử xuyên hai tài nguyên. Còn "exactly-once" của Spring Kafka chỉ bảo đảm chuỗi <em>đọc–xử lý–ghi trong Kafka</em> hoàn tất đúng một lần (bước đọc và xử lý bản thân vẫn at-least-once), không bao gồm CSDL của bạn.'),

        h('4. Idempotent Consumer'),
        p('Vì broker thường giao ít nhất một lần, consumer có thể nhận cùng một bản tin nhiều lần. Richardson: consumer phải <strong>idempotent</strong> (xử lý lặp cho kết quả như xử lý một lần). Ví dụ lỗi: consumer <code>AccountDebited</code> trừ số dư; nhận lặp thì tính sai số dư. Giải pháp: <strong>ghi lại ID bản tin đã xử lý trong CSDL và bỏ qua bản trùng</strong>, bằng bảng <code>PROCESSED_MESSAGE</code> riêng hoặc lưu ID trong thực thể được cập nhật.'),
        code(J`
-- Khoá chính (subscriber, message): cùng một bản tin xử lý ở hai consumer khác nhau là hợp lệ
CREATE TABLE processed_message (
    subscriber_id VARCHAR(255) NOT NULL,
    message_id    VARCHAR(255) NOT NULL,
    processed_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    PRIMARY KEY (subscriber_id, message_id)
);
`, { lang: 'sql' }),
        code(J`
@Component
class LoanHistoryProjector {

    private static final String SUBSCRIBER = "loan-history";
    private final JdbcClient jdbc;

    @KafkaListener(topics = "outbox.event.loan", groupId = SUBSCRIBER)
    @Transactional                                              // dedup + cập nhật nằm trong CÙNG giao dịch CSDL
    void on(ConsumerRecord<String, String> record) {
        String messageId = header(record, "id");                // header "id" do Debezium Outbox Event Router gắn

        int inserted = jdbc.sql("""
                INSERT INTO processed_message (subscriber_id, message_id) VALUES (:s, :m)
                ON CONFLICT DO NOTHING
                """).param("s", SUBSCRIBER).param("m", messageId).update();

        if (inserted == 0) {
            return;                                             // đã xử lý rồi: bỏ qua an toàn
        }
        applyToReadModel(record);                               // cập nhật view; nếu lỗi → rollback cả dòng dedup
    }
}
`),
        ul([
          'Dùng <code>INSERT … ON CONFLICT DO NOTHING</code> và kiểm tra số dòng: nếu để lỗi trùng khoá ném ra thì trong PostgreSQL giao dịch hiện tại đã hỏng. (Cú pháp PostgreSQL, tôi viết theo hiểu biết chung.)',
          '<strong>Dedup và cập nhật phải cùng một giao dịch CSDL</strong>: nếu cập nhật thất bại thì dòng dedup cũng rollback, và lần giao lại sau sẽ được xử lý.',
          'Cách khác: làm cho <strong>chính thao tác</strong> idempotent: ví dụ <code>UPSERT</code> theo khoá nghiệp vụ, đặt trạng thái tuyệt đối (<code>status = RETURNED</code>) thay vì tương đối (<code>balance = balance - 10</code>), hoặc kiểm tra phiên bản (<code>WHERE version = :v</code>).',
          'Dọn <code>processed_message</code> theo tuổi (giữ lâu hơn khoảng thời gian broker có thể giao lại).',
          'Chi tiết kỹ thuật Kafka (<code>enable.idempotence</code>, giao dịch producer, <code>isolation.level</code>) <strong>chưa được tôi xác minh</strong>: trang tài liệu Kafka về delivery semantics không tải được khi tra cứu, và Spring Kafka docs tôi đọc không đề cập <code>enable.idempotence</code>/<code>isolation.level</code>. Đọc trực tiếp tài liệu Kafka.',
        ]),

        h('5. CQRS'),
        p('<strong>CQRS</strong> (Command Query Responsibility Segregation) dùng mô hình <em>khác nhau</em> để cập nhật và để đọc. Richardson dùng nó cho một nhu cầu cụ thể của microservices: truy vấn cần dữ liệu từ nhiều dịch vụ. Giải pháp: một <strong>view database</strong> chỉ đọc, được thiết kế riêng cho truy vấn đó và được cập nhật bằng cách đăng ký <em>sự kiện miền</em> của các dịch vụ sở hữu dữ liệu; thường là NoSQL hoặc bảng phi chuẩn hoá.'),
        code(J`
-- Read model "lịch sử mượn" (do một dịch vụ/module riêng sở hữu, cập nhật từ BookBorrowed/BookReturned)
CREATE TABLE loan_history_view (
    loan_id      UUID PRIMARY KEY,
    member_id    UUID         NOT NULL,
    isbn         VARCHAR(13)  NOT NULL,
    title        VARCHAR(500) NOT NULL,      -- PHI CHUẨN HOÁ: lấy từ sự kiện của Catalog, không join lúc đọc
    borrowed_on  DATE         NOT NULL,
    due_date     DATE         NOT NULL,
    returned_on  DATE,
    late         BOOLEAN      NOT NULL DEFAULT FALSE
);
CREATE INDEX ON loan_history_view (member_id, borrowed_on DESC);
`, { lang: 'sql' }),
        table(['Lợi ích (Richardson)', 'Cái giá'], [
          ['Nhiều view phi chuẩn hoá, mở rộng và nhanh', 'Tăng độ phức tạp'],
          ['Tách mối quan tâm: mô hình lệnh và truy vấn đơn giản hơn', 'Có thể trùng lặp code'],
          ['Bắt buộc trong kiến trúc event sourcing', '<strong>Độ trễ sao chép</strong>: view nhất quán cuối cùng (vừa mượn xong chưa thấy ngay trong lịch sử)'],
        ]),
        warn('<strong>Lời cảnh báo của Fowler:</strong> "với hầu hết hệ thống, CQRS thêm độ phức tạp có rủi ro". Ông thấy nhiều trường hợp CQRS không tốt, kể cả với đội giỏi, và chỉ khuyên dùng cho <em>một phần cụ thể</em> của hệ thống (một Bounded Context), không phải toàn bộ. Lợi ích ông thấy chỉ có hai: một số miền phức tạp dễ xử lý hơn, và ứng dụng hiệu năng cao cần mở rộng đọc/ghi độc lập. <strong>Phương án rẻ hơn</strong>: nếu truy vấn nặng mà miền không phù hợp CQRS, dùng một <em>ReportingDatabase</em> cho truy vấn nặng và để phần còn lại như cũ. Với Library, CQRS cho "lịch sử mượn" là bài tập học; trong dự án thực, một câu truy vấn SQL (hoặc view/materialized view trong cùng CSDL) thường là đủ.'),
        ul([
          '<strong>"Đọc được thứ mình vừa ghi"</strong> (read-your-writes): sau khi ghi, UI có thể hiển thị kết quả lạc quan từ phản hồi của lệnh thay vì đọc ngay từ view, hoặc client poll cho tới khi phiên bản view đủ mới. (Hướng xử lý chung, không từ tài liệu đã đọc.)',
          '<strong>Có thể dựng lại view</strong> từ đầu bằng cách phát lại sự kiện: một lợi thế lớn nếu sự kiện được giữ đủ lâu (Kafka retention/compaction hoặc kho sự kiện).',
        ]),

        h('6. Event sourcing (nhắc ngắn)'),
        ul([
          '<strong>Định nghĩa (Richardson):</strong> lưu trạng thái thực thể như <em>chuỗi sự kiện thay đổi trạng thái</em>; mỗi thay đổi nối thêm một sự kiện (thao tác nguyên tử); trạng thái hiện tại dựng lại bằng cách phát lại; có thể có snapshot.',
          '<strong>Lợi ích:</strong> phát sự kiện đáng tin cậy mỗi khi trạng thái đổi; nhật ký kiểm toán "100% đáng tin"; truy vấn theo thời gian; tránh phần lớn bất khớp object–relational.',
          '<strong>Cái giá:</strong> phong cách lập trình xa lạ (đường cong học tập); <em>kho sự kiện khó truy vấn</em> nên gần như bắt buộc dùng CQRS; cần xử lý dữ liệu nhất quán cuối cùng; phát triển schema sự kiện qua thời gian rất khó.',
          '<strong>Lời khuyên:</strong> đừng dùng event sourcing chỉ vì "có outbox miễn phí"; Outbox cho phép bạn publish sự kiện mà vẫn lưu trạng thái bình thường. Chỉ chọn event sourcing khi lịch sử thay đổi <em>chính là</em> giá trị nghiệp vụ (kế toán, kiểm toán).',
        ]),

        h('7. Thiết kế sự kiện'),
        table(['Vấn đề', 'Khuyến nghị (kinh nghiệm chung, [chưa kiểm chứng từ một nguồn duy nhất])'], [
          ['<strong>Tên và ý nghĩa</strong>', 'Sự kiện là điều <em>đã xảy ra</em> (<code>BookBorrowed</code>), không phải lệnh (<code>BorrowBook</code>); lệnh gửi tới một đích, sự kiện phát cho ai quan tâm'],
          ['<strong>Nội dung</strong>', 'Hai kiểu: <em>thông báo</em> (chỉ ID, consumer gọi lại để lấy chi tiết: kết dính runtime) vs. <em>mang theo trạng thái</em> (đủ dữ liệu cho consumer: tự đủ nhưng schema lớn và rò rỉ nội bộ). Chọn theo nhu cầu; đừng đưa cả entity nội bộ ra ngoài'],
          ['<strong>Thứ tự</strong>', 'Chỉ bảo đảm trong cùng partition/khoá: dùng <code>aggregateid</code> làm khoá. Đừng giả định thứ tự toàn cục'],
          ['<strong>Phiên bản hoá schema</strong>', 'Chỉ thêm trường tuỳ chọn; không đổi nghĩa/xoá trường; thêm <code>version</code> hoặc loại sự kiện mới khi phá vỡ tương thích; kiểm tra tương thích bằng contract test (bài 60) hoặc schema registry'],
          ['<strong>Bản tin độc (poison)</strong>', 'Thử lại có giới hạn rồi chuyển sang <em>dead-letter topic</em> (bài 54–56); cảnh báo khi DLT có bản tin; có công cụ phát lại sau khi sửa'],
          ['<strong>Dữ liệu nhạy cảm</strong>', 'Sự kiện bị lưu lâu và nhiều nơi đọc: đừng đưa mật khẩu, thông tin cá nhân không cần thiết (bài 47–50)'],
        ]),
        tip('Chuỗi an toàn tối thiểu cho mọi tích hợp bất đồng bộ trong hệ thống này: <strong>Outbox (gửi đáng tin) → khoá theo aggregate (thứ tự) → Idempotent Consumer (chịu trùng) → retry có giới hạn + DLT (chịu lỗi) → giám sát độ trễ consumer và kích thước outbox/DLT (phát hiện sớm)</strong>.'),
      ],
      summary: [
        'Không có 2PC giữa dịch vụ: Saga (chuỗi giao dịch cục bộ + giao dịch bù) cho nghiệp vụ xuyên dịch vụ; choreography (sự kiện) cho ít bước, orchestration (state machine) cho nhiều bước; cái giá là không rollback tự động và thiếu cô lập (dùng semantic lock như trạng thái PENDING…).',
        'Transactional Outbox: ghi sự kiện vào bảng outbox trong cùng giao dịch, relay (polling hoặc CDC/Debezium) gửi sau; có thể gửi trùng nên consumer phải idempotent; Kafka transactions không thay được outbox.',
        'Idempotent Consumer: bảng processed_message (subscriber, message) cập nhật cùng giao dịch với tác dụng; hoặc làm thao tác tự idempotent (upsert, trạng thái tuyệt đối).',
        'CQRS: view riêng cập nhật từ sự kiện cho truy vấn xuyên dịch vụ; cái giá là độ phức tạp và nhất quán cuối cùng; Fowler cảnh báo hầu hết hệ thống không nên dùng; event sourcing chỉ khi lịch sử chính là giá trị.',
        'Thiết kế sự kiện: tên quá khứ, khoá theo aggregate cho thứ tự, phiên bản hoá chỉ-thêm, DLT cho bản tin độc, không lộ dữ liệu nhạy cảm.',
      ],
      exercises: [
        { title: 'Outbox tự viết', desc: 'Tạo bảng outbox bằng Flyway, ghi <code>LoanRequested</code> cùng giao dịch với <code>Loan</code>, và viết relay polling gửi lên Kafka. Chứng minh: nếu giao dịch rollback thì không có bản tin; nếu giết relay sau <code>send</code> trước khi xoá dòng thì bản tin được gửi lại (trùng).', hint: 'Dùng Testcontainers (PostgreSQL + Kafka) cho test; gây lỗi giả bằng cách ném exception sau <code>send</code>.' },
        { title: 'Consumer idempotent', desc: 'Viết consumer cập nhật <code>loan_history_view</code> với bảng <code>processed_message</code>. Viết test gửi cùng một bản tin 3 lần và kiểm tra view chỉ thay đổi một lần; thêm test cho trường hợp cập nhật lỗi giữa chừng (dòng dedup phải rollback).', hint: 'Giữ dedup và cập nhật trong một giao dịch.' },
        { title: 'Saga mượn sách', desc: 'Cài saga ở mục 2 giữa lending, catalog, members (có thể là ba module Modulith hoặc ba dịch vụ). Gồm trạng thái PENDING, bước bù thả bản sao, và API trả 202 + poll. Kiểm thử cả đường thành công, hết sách, và hội viên vượt hạn mức.', hint: 'Vẽ sơ đồ trạng thái trước; mỗi chuyển trạng thái là một test.' },
        { title: 'Saga kẹt', desc: 'Giết catalog giữa saga, và gây trùng lệnh. Xác minh: orchestrator gửi lại lệnh idempotent sau timeout, rồi đánh dấu <code>FAILED</code> sau N lần với cảnh báo; khi catalog sống lại thì dữ liệu nhất quán (không giữ hai bản sao).', hint: 'Lệnh giữ bản sao phải idempotent theo <code>loanId</code>.' },
        { title: 'CQRS có đáng không?', desc: 'Cài view lịch sử mượn như mục 5 rồi so sánh với một câu SQL join trực tiếp (trong monolith). Đo độ trễ truy vấn và mô tả độ trễ cập nhật view. Viết ADR: khi nào bạn chọn view riêng, khi nào chỉ cần SQL.', hint: 'Đừng quên chi phí vận hành: thêm consumer, dedup, dựng lại view.' },
      ],
      quiz: [
        { q: 'Vì sao Transactional Outbox vẫn đòi hỏi consumer idempotent?', options: ['Vì Kafka lỗi', 'Relay có thể sập sau khi gửi nhưng trước khi ghi nhận đã gửi, rồi gửi lại khi khởi động lại: bản tin có thể đến nhiều lần', 'Vì outbox chậm', 'Vì cần JSON'], answer: 1, explain: 'Outbox đảm bảo "gửi khi và chỉ khi commit", không đảm bảo "gửi đúng một lần".' },
        { q: 'Trong saga, "giao dịch bù" là gì?', options: ['Rollback tự động của CSDL', 'Một hành vi nghiệp vụ thật (ví dụ thả bản sao đã giữ) hoàn tác ảnh hưởng của một bước đã thành công', 'Retry', 'Lệnh COMMIT thứ hai'], answer: 1, explain: 'Không có rollback tự động giữa dịch vụ; bạn phải thiết kế bước bù.' },
        { q: 'Với Debezium Outbox Event Router, vì sao không nên đánh dấu dòng "đã gửi" bằng UPDATE?', options: ['UPDATE chậm', 'Outbox được kỳ vọng chỉ INSERT: DELETE bị lọc, UPDATE mặc định chỉ cảnh báo; nên xoá định kỳ dòng cũ', 'Debezium cấm mọi thao tác', 'Không có lý do'], answer: 1, explain: 'Theo tài liệu Debezium: outbox như hàng đợi INSERT-only.' },
        { q: 'Fowler nói gì về CQRS?', options: ['Nên dùng cho mọi hệ thống', 'Với hầu hết hệ thống CQRS thêm độ phức tạp có rủi ro; chỉ dùng cho phần cụ thể (Bounded Context) khi miền phức tạp hoặc cần mở rộng đọc/ghi độc lập', 'Chỉ dùng với Kafka', 'Không bao giờ dùng'], answer: 1, explain: 'Ông ưu tiên phương án đơn giản hơn như ReportingDatabase khi chỉ cần truy vấn nặng.' },
      ],
    },

    /* ───────────────────────── BÀI 75 ───────────────────────── */
    75: {
      time: '180 phút', level: 'Chuyên gia',
      goals: [
        'Có phương pháp thiết kế hệ thống: yêu cầu, ước lượng, thiết kế, đánh đổi, kiểm chứng',
        'Ước lượng sơ bộ (back-of-envelope) số request, dữ liệu, kết nối DB cho Library',
        'Mở rộng: stateless, cân bằng tải, read replica, phân vùng, hàng đợi, giới hạn tốc độ',
        'Dùng cache đúng: cache-aside, TTL, vô hiệu hoá, cache stampede; cache với Spring',
        'Hiểu nhất quán: mạnh vs cuối cùng, CAP/PACELC, idempotency key, optimistic locking; và độ sẵn sàng/SLO',
      ],
      blocks: [
        note('Khác các bài trước, bài này <strong>không dựa trên một tài liệu chính thức duy nhất</strong>: nó tổng hợp các nguyên tắc thiết kế hệ thống phổ biến, ghép với những gì bạn đã học (cache, DB, Kafka, Kubernetes, quan sát). Các <em>con số</em> là ví dụ minh hoạ để rèn cách tính, không phải thông số của hệ thống bạn. Hãy luôn <strong>đo trên hệ thống thật</strong> (bài 61–63) trước khi quyết định.'),

        h('1. Phương pháp: từ yêu cầu tới đánh đổi'),
        ol([
          '<strong>Làm rõ yêu cầu chức năng:</strong> hệ thống làm gì, cho ai? (Library: tìm sách, mượn/trả, gia hạn, thông báo hạn trả.)',
          '<strong>Yêu cầu phi chức năng (số hoá):</strong> số người dùng, request/giây, độ trễ mục tiêu (ví dụ p95 &lt; 300 ms), độ sẵn sàng (SLO, ví dụ 99,9%), độ bền dữ liệu, độ tươi chấp nhận được, ngân sách chi phí.',
          '<strong>Ước lượng:</strong> lưu lượng đỉnh, khối lượng dữ liệu, băng thông, số kết nối. Mục đích: biết bài toán thuộc <em>cỡ</em> nào (một máy đủ? cần phân vùng?).',
          '<strong>Thiết kế đơn giản nhất đáp ứng yêu cầu</strong>, rồi tìm <em>điểm nghẽn đầu tiên</em> và xử lý nó (không tối ưu sớm mọi thứ).',
          '<strong>Nêu rõ đánh đổi:</strong> mỗi quyết định được gì, mất gì (nhất quán vs độ trễ, đơn giản vs mở rộng, chi phí vs dự phòng). Ghi thành ADR.',
          '<strong>Kiểm chứng:</strong> test tải, kiểm thử hỗn loạn, theo dõi SLO sau khi chạy.',
        ]),
        tip('Quy tắc vàng: <strong>đơn giản trước, đo, rồi mới mở rộng</strong>. Một PostgreSQL được đặt chỉ mục đúng trên một máy khá phục vụ được lưu lượng khiến nhiều người nghĩ cần phân vùng/microservices. Phần lớn "vấn đề mở rộng" thực ra là truy vấn thiếu chỉ mục, N+1 (bài 40), pool cấu hình sai (bài 58), hoặc thiếu cache ở đúng chỗ.'),

        h('2. Ước lượng sơ bộ: ví dụ Library'),
        table(['Giả định (ví dụ)', 'Phép tính', 'Kết quả'], [
          ['1.000.000 hội viên, 10% hoạt động mỗi ngày', '100.000 người dùng/ngày', '—'],
          ['Mỗi người ~ 20 request/ngày (tìm, xem, mượn…)', '100.000 × 20 = 2.000.000 request/ngày', '≈ 23 request/giây trung bình (÷ 86.400 s)'],
          ['Đỉnh gấp ~10 lần trung bình (giờ cao điểm)', '23 × 10', '≈ 230 request/giây đỉnh'],
          ['Tỷ lệ đọc : ghi = 95 : 5', '230 × 5%', '≈ 12 ghi/giây đỉnh; ≈ 220 đọc/giây'],
          ['Sách: 2.000.000 đầu sách × ~2 KB', '2.000.000 × 2 KB', '≈ 4 GB: vừa một máy, vừa bộ nhớ'],
          ['Khoản mượn: 10.000/ngày × ~300 B × 365 ngày × 5 năm', '≈ 18 triệu dòng × 300 B', '≈ 5,5 GB: một bảng PostgreSQL có chỉ mục là ổn'],
          ['Mỗi instance: pool 10 kết nối; HPA tối đa 8 instance (bài 67)', '8 × 10', '80 kết nối tới DB (so với <code>max_connections</code>, mặc định PostgreSQL 100)'],
        ]),
        ul([
          '<strong>Kết luận từ số liệu:</strong> với quy mô này, <em>một PostgreSQL + 2–3 instance ứng dụng + cache cho tìm kiếm phổ biến</em> là đủ rộng rãi. Cần microservices hay sharding không đến từ tải mà (nếu có) từ tổ chức nhóm/nhịp phát hành (bài 73).',
          '<strong>Luật Little</strong> (trung bình số yêu cầu đang xử lý = tốc độ đến × thời gian xử lý): 230 req/s × 0,1 s = 23 request đồng thời. Với virtual threads (bài 58) không lo cạn luồng, nhưng <strong>pool DB vẫn là điểm nghẽn</strong>: 23 truy vấn đồng thời cần pool đủ (và DB đủ nhân).',
          '<strong>Đỉnh quyết định thiết kế, không phải trung bình</strong>: sự kiện bất thường (mùa thi, khuyến mãi) có thể gấp trăm lần: cần giới hạn tốc độ và hàng đợi (mục 3).',
        ]),

        h('3. Mở rộng'),
        table(['Kỹ thuật', 'Dùng khi', 'Lưu ý'], [
          ['<strong>Stateless + nhân bản ứng dụng</strong> (HPA, bài 67)', 'CPU/luồng ứng dụng là điểm nghẽn', 'Trạng thái đưa ra ngoài (DB, Redis); phiên bằng JWT thay vì session cục bộ (bài 47); nhớ tổng kết nối DB'],
          ['<strong>Chỉ mục và tối ưu truy vấn</strong>', 'Luôn làm trước', '<code>EXPLAIN ANALYZE</code>; chỉ mục theo truy vấn thật; tránh N+1 (bài 40); phân trang <em>keyset</em> thay vì <code>OFFSET</code> lớn'],
          ['<strong>Cache</strong> (mục 4)', 'Đọc nhiều, dữ liệu chấp nhận hơi cũ', 'Nhất quán cuối cùng; vô hiệu hoá là chỗ khó'],
          ['<strong>Read replica</strong>', 'Đọc nặng; cần mở rộng đọc mà vẫn SQL', 'Độ trễ sao chép: đọc có thể cũ; chuyển truy vấn "đọc ngay sau ghi" về primary'],
          ['<strong>Hàng đợi / xử lý bất đồng bộ</strong> (Kafka/RabbitMQ, bài 54–56)', 'Việc chậm hoặc đột biến (gửi email, báo cáo)', '"Cân bằng tải bằng hàng đợi": hấp thụ đỉnh; cần idempotency, DLT (bài 74); trả 202 + poll'],
          ['<strong>Giới hạn tốc độ / chống quá tải</strong>', 'Bảo vệ khỏi client lạm dụng, bão retry', 'Ở gateway (bài 73); trả 429 + <code>Retry-After</code>; <em>load shedding</em>: từ chối sớm tốt hơn sập hết'],
          ['<strong>Phân vùng (sharding)</strong>', 'Một máy CSDL không còn đủ (ghi hoặc dữ liệu)', 'Phức tạp lớn: truy vấn xuyên shard, giao dịch xuyên shard, chọn khoá phân vùng; để cuối cùng'],
          ['<strong>CDN</strong>', 'Nội dung tĩnh/ít đổi (ảnh bìa, JS)', 'Header cache đúng (<code>Cache-Control</code>, <code>ETag</code>)'],
        ]),
        code(J`
-- Phân trang KEYSET: ổn định và nhanh, khác OFFSET (chậm dần theo trang và dễ lặp/sót khi dữ liệu đổi)
SELECT loan_id, title, borrowed_on
FROM loan_history_view
WHERE member_id = :member
  AND (borrowed_on, loan_id) < (:lastBorrowedOn, :lastLoanId)     -- "con trỏ" từ phần tử cuối trang trước
ORDER BY borrowed_on DESC, loan_id DESC
LIMIT 20;
`, { lang: 'sql' }),

        h('4. Cache'),
        p('Cache giảm độ trễ và tải DB bằng cách giữ bản sao dữ liệu đọc nhiều ở nơi nhanh hơn. Đổi lại: <strong>dữ liệu có thể cũ</strong> và bạn phải quyết định khi nào bản sao hết hạn. ("Hai việc khó trong khoa học máy tính: vô hiệu hoá cache và đặt tên".)'),
        table(['Chiến lược', 'Cách hoạt động', 'Ưu / nhược'], [
          ['<strong>Cache-aside</strong> (lazy)', 'Đọc: tìm cache; trượt thì đọc DB rồi nạp cache. Ghi: ghi DB rồi <em>xoá</em> mục cache', 'Phổ biến, đơn giản, chịu được cache chết; lần đọc đầu chậm; có cửa sổ cũ'],
          ['<strong>Write-through</strong>', 'Ghi qua cache, cache ghi DB đồng bộ', 'Cache luôn mới; ghi chậm hơn; ít dùng với Redis tự quản lý'],
          ['<strong>Write-behind</strong>', 'Ghi cache trước, DB sau (bất đồng bộ)', 'Ghi nhanh; <em>rủi ro mất dữ liệu</em> nếu cache chết: tránh cho dữ liệu quan trọng'],
          ['<strong>TTL</strong>', 'Mục tự hết hạn sau một thời gian', 'Giới hạn độ cũ tối đa mà không cần vô hiệu hoá chủ động; luôn nên có'],
        ]),
        code(J`
@Configuration
@EnableCaching
class CacheConfig { }

@Service
class BookQueryService {

    // sync = true: khi trượt cache, CHỈ MỘT luồng nạp, các luồng khác chờ → giảm "cache stampede"
    @Cacheable(cacheNames = "books", key = "#isbn", sync = true)
    public BookView find(String isbn) {
        return repository.findViewByIsbn(isbn).orElseThrow();
    }

    // Cache-aside khi ghi: xoá mục cache sau khi cập nhật DB thành công
    @CacheEvict(cacheNames = "books", key = "#command.isbn()")
    @Transactional
    public void update(UpdateBook command) { ... }
}
`),
        code(J`
# Redis làm bộ nhớ cache (bài 43–44): luôn đặt TTL; đặt tiền tố khoá để tránh đụng nhau
spring.cache.type=redis
spring.cache.redis.time-to-live=10m
spring.cache.redis.key-prefix=library:
spring.cache.redis.use-key-prefix=true
`, { lang: 'properties' }),
        warn('<strong>Các cạm bẫy của cache:</strong> (1) <em>Cache stampede</em>: mục nóng hết hạn, hàng nghìn request cùng đập vào DB: dùng <code>sync = true</code>, TTL có <strong>jitter</strong> (ngẫu nhiên hoá), nạp trước. (2) <em>Dữ liệu cũ sau khi ghi</em>: <code>@CacheEvict</code> trong giao dịch chưa commit có thể bị đọc lại giá trị cũ rồi nạp lại vào cache; đặt evict <em>sau commit</em> hoặc chấp nhận TTL ngắn. (3) <em>Cache dữ liệu theo người dùng</em> mà quên khoá có định danh: lộ dữ liệu người này cho người kia (lỗi bảo mật!). (4) <em>Cache lỗi/giá trị rỗng</em> quá lâu. (5) Cache làm <strong>che</strong> vấn đề truy vấn chậm: sửa truy vấn trước. (6) Đo <em>tỷ lệ trúng</em> (hit ratio, metric Micrometer của cache): cache hit thấp là cache vô dụng và tốn chi phí. Các chi tiết cấu hình Redis cache và thuộc tính <code>spring.cache.redis.*</code> tôi viết theo hiểu biết chung: đối chiếu tài liệu Boot (bài 43–44).'),

        h('5. Nhất quán'),
        h3('Mạnh và cuối cùng'),
        table(['', 'Nhất quán mạnh', 'Nhất quán cuối cùng (eventual)'], [
          ['Nghĩa', 'Sau khi ghi thành công, mọi lần đọc sau đều thấy giá trị mới', 'Nếu ngừng ghi, các bản sao cuối cùng hội tụ; trong lúc đó có thể thấy giá trị cũ'],
          ['Cái giá', 'Độ trễ cao hơn, khó mở rộng/chịu lỗi phân vùng', 'Phải thiết kế để chịu dữ liệu cũ, xung đột, trùng lặp'],
          ['Ví dụ trong Library', 'Một giao dịch DB trong một aggregate (hai người không mượn cùng bản sao cuối)', 'Lịch sử mượn (CQRS), thống kê, thông báo, cache, replica đọc'],
        ]),
        ul([
          '<strong>CAP</strong> (Brewer): khi có <em>phân vùng mạng</em> giữa các nút, hệ phân tán phải chọn giữa nhất quán (từ chối/chờ) và sẵn sàng (trả lời có thể cũ). <strong>PACELC</strong> mở rộng: ngay cả khi <em>không</em> có phân vùng vẫn phải đánh đổi giữa độ trễ và nhất quán. Đây là lời nhắc rằng đánh đổi là cố hữu, không phải công thức chọn "2 trong 3".',
          '<strong>Giữ nhất quán mạnh ở nơi nó thực sự quan trọng</strong> (số bản sao còn lại, tiền) và chấp nhận cuối cùng ở phần còn lại. Chia ranh giới aggregate theo đúng điều đó (bài 71).',
        ]),
        h3('Cạnh tranh ghi: optimistic locking'),
        code(J`
@Entity
class BookCopy {
    @Id UUID id;
    @Version long version;                       // JPA: ghi đồng thời → ObjectOptimisticLockingFailureException (bài 41)
    boolean available;

    void reserve() {
        if (!available) throw new IllegalStateException("Bản sao đã được mượn");
        available = false;
    }
}
// Hai giao dịch cùng đọc version=3 và cùng reserve: giao dịch commit sau thất bại → thử lại hoặc báo conflict (409).
`),
        h3('Idempotency key cho API ghi'),
        p('Client mạng lỗi sẽ gửi lại <code>POST /loans</code>; không có biện pháp, hội viên bị mượn hai lần. <strong>Idempotency-Key</strong>: client sinh một khoá duy nhất cho mỗi <em>ý định</em> và gửi kèm; server lưu kết quả theo khoá và trả lại kết quả cũ khi gặp khoá đó lần nữa.'),
        code(J`
CREATE TABLE idempotency_key (
    key            VARCHAR(100) PRIMARY KEY,
    request_hash   VARCHAR(64)  NOT NULL,          -- phát hiện cùng khoá nhưng nội dung khác → 422
    response_status INT,
    response_body  JSONB,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
`, { lang: 'sql' }),
        ul([
          'Luồng: (1) <code>INSERT</code> khoá (trùng → đã có kết quả hoặc đang xử lý → trả kết quả đã lưu/409); (2) thực hiện nghiệp vụ; (3) lưu kết quả; <strong>tất cả trong một giao dịch</strong> để khoá và tác dụng cùng sống hoặc cùng chết.',
          'Đặt TTL cho bảng này (ví dụ 24 giờ). Đây là mẫu thông dụng trong API thanh toán (Idempotency-Key header); không phải chuẩn bắt buộc nên hãy thống nhất tên header trong hợp đồng API của bạn.',
        ]),

        h('6. Độ sẵn sàng và chịu lỗi'),
        ul([
          '<strong>SLI/SLO/SLA:</strong> SLI là chỉ số đo (tỷ lệ request thành công, p95); SLO là mục tiêu nội bộ (99,9%/30 ngày); SLA là cam kết có hậu quả. SLO cho bạn <strong>ngân sách lỗi (error budget)</strong>: 99,9% ≈ 43 phút ngừng/30 ngày. Dùng nó để cân giữa tốc độ phát hành và ổn định (bài 62: cảnh báo theo SLO/triệu chứng).',
          '<strong>Dự phòng:</strong> ≥ 2 instance ở ≥ 2 vùng khả dụng (bài 69); loại bỏ điểm đơn lỗi (DB primary: replica + failover; broker: cụm); nhưng mỗi dự phòng thêm tiền và độ phức tạp: dự phòng đến mức SLO yêu cầu.',
          '<strong>Chịu lỗi từng phần</strong> (bài 73): timeout, retry + jitter chỉ thao tác idempotent, circuit breaker, bulkhead, fallback, <em>suy giảm êm</em> (graceful degradation): khi dịch vụ gợi ý chết, vẫn cho tìm sách, chỉ ẩn gợi ý.',
          '<strong>Backpressure và load shedding:</strong> hệ thống quá tải nên từ chối sớm (429/503 + <code>Retry-After</code>) hơn là xếp hàng vô hạn rồi sập; hàng đợi vô hạn chỉ che giấu vấn đề và làm tăng độ trễ.',
          '<strong>Sao lưu và khôi phục</strong> (bài 69): RPO/RTO, thử khôi phục định kỳ; <strong>triển khai an toàn</strong> (bài 66–67): rolling/canary + rollback nhanh.',
        ]),

        h('7. Quy trình mẫu cho một bài thiết kế'),
        code(J`
Đề: "Library tăng lên 1.000.000 hội viên, ra mắt app di động, cần thông báo hạn trả theo thời gian thực."

1. Yêu cầu     chức năng: tìm, mượn/trả, gia hạn, thông báo. phi chức năng: p95 < 300 ms, 99,9%, dữ liệu mượn không được mất.
2. Ước lượng   ~230 req/s đỉnh, 95% đọc, DB ~10 GB, ~80 kết nối tối đa (bảng ở mục 2).
3. Thiết kế 0  monolith module hoá (bài 72) + PostgreSQL + Redis cache tìm kiếm + Kafka cho thông báo (Outbox).
4. Điểm nghẽn  đo: tìm kiếm full-text chậm → chỉ mục GIN / tìm kiếm chuyên dụng; thông báo hàng loạt → hàng đợi + giới hạn.
5. Đánh đổi    cache tìm kiếm TTL 5 phút (chấp nhận cũ); lịch sử mượn qua view (nhất quán cuối cùng); mượn sách = giao dịch mạnh trong 1 aggregate.
6. Rủi ro      thông báo trùng (idempotent consumer), Kafka chết (outbox đệm), đỉnh đầu học kỳ (giới hạn tốc độ + HPA).
7. Kiểm chứng  test tải k6 ở 3× đỉnh dự kiến; chaos: tắt Redis/Kafka; theo dõi SLO 30 ngày; xem lại ADR sau mỗi mốc.
`, { lang: 'text', title: 'Khung trả lời' }),
        note('Chất lượng của thiết kế đến từ <strong>chuỗi lý do</strong> (yêu cầu → số liệu → điểm nghẽn → đánh đổi), không đến từ việc liệt kê công nghệ. Một thiết kế đơn giản có số liệu và cách kiểm chứng luôn thắng một thiết kế "hiện đại" không giải thích được vì sao.'),
      ],
      summary: [
        'Phương pháp: yêu cầu (chức năng + phi chức năng số hoá) → ước lượng → thiết kế đơn giản nhất → tìm điểm nghẽn → nêu đánh đổi (ADR) → kiểm chứng bằng đo.',
        'Ước lượng sơ bộ cho biết cỡ bài toán: tính request đỉnh, dữ liệu, tổng kết nối DB (Pod × pool); luật Little cho đồng thời; đỉnh quyết định thiết kế.',
        'Mở rộng theo thứ tự rẻ → đắt: chỉ mục/truy vấn → cache → stateless + nhân bản → read replica → hàng đợi + giới hạn tốc độ → phân vùng (cuối cùng).',
        'Cache: cache-aside + TTL (có jitter), chống stampede (<code>sync = true</code>), cẩn thận vô hiệu hoá, khoá theo người dùng, đo hit ratio.',
        'Nhất quán: mạnh trong một aggregate, cuối cùng giữa các phần; optimistic locking, idempotency key; SLO + error budget, dự phòng tương xứng, suy giảm êm, load shedding.',
      ],
      exercises: [
        { title: 'Ước lượng cho hệ thống của bạn', desc: 'Lấy số liệu thực của Library (hoặc đặt giả định hợp lý), tính request/giây trung bình và đỉnh, kích thước dữ liệu 5 năm, tổng kết nối DB. Viết kết luận: một máy DB đủ hay không, cần cache ở đâu.', hint: 'Dùng bảng ở mục 2 làm khuôn.' },
        { title: 'Cache và chống stampede', desc: 'Cache <code>find(isbn)</code> bằng Redis với TTL; viết test tải (k6) để thấy tỷ lệ trúng cache. Cố ý cho mục nóng hết hạn và đo số truy vấn DB với/không <code>sync = true</code> và với/không jitter.', hint: 'Bật metric cache của Micrometer và theo dõi trên Grafana (bài 62).' },
        { title: 'Idempotency key', desc: 'Thêm header <code>Idempotency-Key</code> cho <code>POST /loans</code>. Viết test: gửi cùng khoá hai lần song song → chỉ một khoản mượn; cùng khoá khác nội dung → lỗi; hết hạn TTL → xử lý lại.', hint: 'Giữ chèn khoá, nghiệp vụ và lưu kết quả trong một giao dịch.' },
        { title: 'Tranh chấp bản sao cuối', desc: 'Còn đúng một bản sao, 50 hội viên cùng mượn song song. Cài bằng optimistic locking (<code>@Version</code>) và so với khoá bi quan (<code>SELECT … FOR UPDATE</code>): đo throughput, số lần thử lại, và đảm bảo đúng một người thành công.', hint: 'Dùng <code>ExecutorService</code> với virtual threads để tạo cạnh tranh.' },
        { title: 'Kiểm thử hỗn loạn và SLO', desc: 'Định nghĩa SLO (ví dụ 99,5% request mượn sách thành công trong 300 ms). Dựng dashboard + cảnh báo theo error budget. Tắt lần lượt Redis, một replica, Kafka; ghi lại hệ thống suy giảm thế nào và chỉnh thiết kế (fallback, timeout) cho tới khi giữ được SLO.', hint: 'Dùng kịch bản trong dự án cuối giai đoạn để thống nhất cách đo.' },
      ],
      quiz: [
        { q: 'Vì sao nên thêm jitter vào TTL của cache?', options: ['Để cache dùng ít bộ nhớ hơn', 'Để các mục không hết hạn đồng loạt, tránh cache stampede (hàng loạt request cùng đập vào DB)', 'Để mã hoá', 'Không có lý do'], answer: 1, explain: 'TTL giống hệt khiến nhiều mục hết hạn cùng lúc.' },
        { q: 'Idempotency-Key giải quyết vấn đề gì?', options: ['Chậm', 'Client gửi lại yêu cầu ghi (do mạng lỗi/timeout) không gây tác dụng kép; server trả lại kết quả đã lưu', 'Bảo mật', 'Phân trang'], answer: 1, explain: 'Khoá gắn với ý định của client; lần gửi lại nhận cùng kết quả.' },
        { q: 'Thứ tự "rẻ → đắt" hợp lý của các kỹ thuật mở rộng là?', options: ['Sharding trước, chỉ mục sau', 'Chỉ mục/tối ưu truy vấn → cache → nhân bản ứng dụng → read replica/hàng đợi → sharding cuối cùng', 'Microservices trước', 'Luôn bắt đầu bằng Kafka'], answer: 1, explain: 'Xử lý điểm nghẽn bằng cách rẻ nhất trước; sharding phức tạp nhất.' },
        { q: 'SLO 99,9% trong 30 ngày tương ứng ngân sách lỗi khoảng bao nhiêu thời gian ngừng?', options: ['Khoảng 43 phút', 'Khoảng 7 giờ', 'Khoảng 4 phút', 'Không ngừng'], answer: 0, explain: '0,1% × 30 ngày × 24 giờ × 60 phút ≈ 43 phút.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 10 ─────────────────────── */
    p10: {
      time: '30–40 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Tái cấu trúc Library thành modular monolith theo DDD + hexagonal, được bảo vệ bằng test kiến trúc',
        'Tách một module thành dịch vụ độc lập với gateway, gọi chịu lỗi và dữ liệu riêng',
        'Giao tiếp bất đồng bộ đáng tin cậy: Outbox, idempotent consumer, saga có bù, read model',
        'Viết tài liệu thiết kế có số liệu: ước lượng, đánh đổi (ADR), kiểm thử hỗn loạn, SLO',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Biến Library từ ứng dụng phân tầng thành một <strong>hệ thống có kiến trúc có chủ đích</strong>: modular monolith với ranh giới được kiểm tra, một dịch vụ được tách ra có chủ đích, giao tiếp bất đồng bộ chịu lỗi, và bộ tài liệu quyết định kiến trúc chứng minh bạn hiểu <em>vì sao</em> chứ không chỉ <em>làm gì</em>.'),

        h('2. Yêu cầu'),
        h3('A. Mô hình miền và ranh giới (bài 70–71)'),
        ul([
          '<code>CONTEXT-MAP.md</code>: các bounded context (catalog, members, lending, notification, tuỳ chọn fines), thuật ngữ nhập nhằng và nghĩa theo từng context, quan hệ thượng/hạ nguồn, nơi cần ACL (ví dụ isbn-service).',
          'Module <code>lending</code> theo hexagonal: <code>domain</code> (aggregate <code>Loan</code>, value object bằng record, <code>LoanPolicy</code>), <code>application</code> (use case, port ra), <code>adapter</code> (web, persistence). Domain <strong>không</strong> import Spring/JPA.',
          'Use case trả kết quả sealed; test nghiệp vụ bằng <strong>fake trong bộ nhớ</strong> (không Spring), tổng cộng chạy dưới vài trăm mili-giây.',
          '<strong>Test ArchUnit</strong>: tầng (adapter → application → domain), domain sạch, không chu trình. Cố ý phá để thấy test đỏ rồi sửa.',
          'ADR cho quyết định: domain thuần hay gộp JPA; module nào dùng hexagonal đầy đủ và module nào để phân tầng đơn giản (catalog) và <em>vì sao</em>.',
        ]),
        h3('B. Modular monolith (bài 72)'),
        ul([
          'Chia thành module <code>catalog</code>, <code>members</code>, <code>lending</code>, <code>notification</code> bằng Spring Modulith; <code>package-info.java</code> với <code>allowedDependencies</code>; <code>ModularityTests.verify()</code> trong CI và <code>Documenter</code> sinh sơ đồ commit vào <code>docs/</code>.',
          'Giao tiếp giữa module chủ yếu bằng <strong>sự kiện</strong> (<code>@ApplicationModuleListener</code>); Event Publication Registry bật với bảng tạo bằng Flyway; chiến lược dọn bản ghi hoàn tất (<code>completion-mode</code>) và gửi lại bản ghi lỗi.',
          'Mỗi module <code>@ApplicationModuleTest</code> + <code>Scenario</code>; mock bean module khác; test sự kiện đến đúng.',
          'Mỗi module có <strong>schema/tiền tố bảng riêng, không khoá ngoại xuyên module</strong>; tham chiếu module khác bằng ID.',
        ]),
        h3('C. Tách một dịch vụ và cổng vào (bài 73)'),
        ul([
          'Tách <code>notification</code> (hoặc <code>catalog</code> nếu bạn muốn thử thách hơn) thành ứng dụng Spring Boot riêng, CSDL riêng, user CSDL riêng với quyền riêng.',
          'Monolith gọi dịch vụ đó (nếu cần gọi đồng bộ) qua <strong>HTTP service client</strong> với <strong>timeout</strong>, retry có backoff + jitter cho thao tác idempotent, <strong>circuit breaker</strong> và bulkhead; có fallback hợp lý.',
          '<strong>API Gateway</strong> (Spring Cloud Gateway WebMVC hoặc WebFlux; ghi rõ lý do chọn): định tuyến, JWT Keycloak, giới hạn tốc độ, health mở, <strong>không có nghiệp vụ</strong> trong gateway.',
          'Trên Kubernetes dùng Service DNS, <strong>không</strong> chạy Eureka/Config Server trừ khi bạn nêu rõ lý do trong ADR.',
          'Chạy được toàn bộ bằng Compose (bài 65) và/hoặc kind (bài 67); pipeline CI build cả hai ứng dụng (bài 66).',
        ]),
        h3('D. Giao tiếp bất đồng bộ đáng tin cậy (bài 74)'),
        ul([
          '<strong>Outbox</strong>: sự kiện <code>BookBorrowed</code>/<code>BookReturned</code> được gửi tới Kafka qua outbox (chọn một: Modulith outbox mode, relay polling tự viết, hoặc Debezium); chứng minh bằng test: giao dịch rollback → không có sự kiện; giết relay giữa chừng → sự kiện đến (có thể trùng).',
          '<strong>Idempotent consumer</strong> với <code>processed_message</code> (cùng giao dịch với tác dụng); test gửi một bản tin nhiều lần và bản tin lỗi giữa chừng; DLT cho bản tin độc với cảnh báo.',
          '<strong>Saga mượn sách</strong> (lending–catalog–members) với trạng thái <code>PENDING</code>, ít nhất một bước bù (thả bản sao), API trả 202 + poll; xử lý saga kẹt (gửi lại lệnh idempotent, trạng thái <code>FAILED</code> + cảnh báo). Chọn choreography hay orchestration và ghi lý do.',
          '<strong>Read model</strong> <code>loan_history_view</code> cập nhật từ sự kiện, có thể dựng lại từ đầu; ADR so sánh với truy vấn SQL trực tiếp (có đáng dùng CQRS không?).',
          'Hợp đồng sự kiện có phiên bản hoá và contract test (Pact, bài 60) giữa producer và consumer.',
        ]),
        h3('E. Thiết kế hệ thống và kiểm chứng (bài 75)'),
        ul([
          '<code>DESIGN.md</code> theo khung bài 75: yêu cầu số hoá (SLO), ước lượng (request/giây đỉnh, dữ liệu 5 năm, tổng kết nối DB), thiết kế, điểm nghẽn <em>đo được</em>, đánh đổi, rủi ro.',
          '<strong>Cache</strong> cho truy vấn tìm kiếm/chi tiết sách: cache-aside + TTL có jitter + chống stampede; số liệu hit ratio và độ giảm tải DB.',
          '<strong>Idempotency-Key</strong> cho <code>POST /loans</code> và test song song; <strong>optimistic locking</strong> cho bản sao cuối với test cạnh tranh.',
          '<strong>Test tải</strong> (k6/hey) ở 2–3× đỉnh dự kiến; <strong>kiểm thử hỗn loạn</strong>: tắt Redis, dịch vụ notification, Kafka; làm trùng và đảo thứ tự sự kiện. Mỗi kịch bản có ghi chép: kỳ vọng, quan sát, chỉnh sửa.',
          'Dashboard + cảnh báo theo SLO (bài 62), tracing xuyên gateway → monolith → dịch vụ → Kafka (bài 61).',
          '<strong>ADR</strong> cho mỗi quyết định lớn (ít nhất 6): vì sao hexagonal ở lending; vì sao modulith; vì sao tách notification; chọn kiểu outbox/relay; choreography vs orchestration; có/không CQRS; có/không Eureka/Config Server; cache TTL.',
        ]),

        h('3. Cấu trúc đề xuất'),
        code(J`
library/
├── library-app/                       (modular monolith)
│   └── src/main/java/com/acme/library/
│       ├── LibraryApplication.java
│       ├── catalog/   members/   lending/ (domain, application, adapter, package-info.java)
│       └── notification/ (nếu CHƯA tách; sau khi tách thì chỉ còn client/ACL)
├── notification-service/              (dịch vụ được tách)
├── api-gateway/
├── compose.yaml, k8s/                 (bài 65, 67)
├── docs/
│   ├── CONTEXT-MAP.md   DESIGN.md
│   ├── adr/ 0001-hexagonal-lending.md  0002-modulith.md  0003-extract-notification.md  ...
│   ├── modules/  (PlantUML + canvas do Documenter sinh)
│   └── chaos/    (ghi chép từng kịch bản)
└── benchmarks/  (k6, kết quả cache/tải)
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Context map, hexagonal + DDD cho lending, fake test, ArchUnit', '7 giờ'],
          ['2', 'Spring Modulith: chia module, verify, sự kiện, registry, test module, Documenter', '6 giờ'],
          ['3', 'Tách notification, gateway, HTTP client chịu lỗi, Compose/kind, CI', '7 giờ'],
          ['4', 'Outbox + Kafka, idempotent consumer, DLT, contract test', '6 giờ'],
          ['5', 'Saga mượn sách + read model + xử lý saga kẹt', '6 giờ'],
          ['6', 'Cache, idempotency key, locking, test tải, kiểm thử hỗn loạn, SLO, DESIGN.md và ADR', '6 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Phá có chủ đích một quy tắc (import Spring vào domain, truy cập <code>lending.internal</code> từ module khác, tạo chu trình) làm <strong>test kiến trúc đỏ</strong> trong CI.',
          'Test nghiệp vụ lending chạy không Spring, nhanh; chuyển adapter persistence sang bản giả không phải sửa use case.',
          'Tắt dịch vụ notification: mượn sách vẫn thành công (nhất quán cuối cùng); khi bật lại, thông báo đến đúng một lần có hiệu lực dù bản tin được giao nhiều lần.',
          'Giết relay/consumer giữa chừng và gửi trùng bản tin: không có dữ liệu sai, không bản ghi mồ côi trong view.',
          'Saga: đường thành công, hết sách, vượt hạn mức, và saga kẹt đều có test; không bao giờ giữ hai bản sao cho một khoản mượn.',
          'Có số liệu trước/sau cho cache và cho cải thiện từ test tải; SLO có dashboard và cảnh báo; mỗi kịch bản hỗn loạn có ghi chép.',
          'Mỗi ADR nêu <em>bối cảnh, lựa chọn thay thế, lý do, hệ quả</em>; có ít nhất một ADR nói "chúng tôi KHÔNG dùng X vì…" (ví dụ không dùng Eureka, không event sourcing).',
          'Không có nghiệp vụ trong gateway; không CSDL dùng chung giữa monolith và dịch vụ đã tách.',
        ]),
        h3('Mở rộng'),
        ul([
          'Tách thêm <code>catalog</code> thành dịch vụ có read model tìm kiếm riêng (OpenSearch/Elasticsearch hoặc PostgreSQL full-text) cập nhật qua sự kiện.',
          'Thử Debezium + Outbox Event Router cho một luồng và so sánh với relay tự viết (độ trễ, vận hành, thứ tự).',
          'Thử event sourcing cho đúng một aggregate (ví dụ <code>Fine</code>/phạt) và ghi lại chi phí thực tế.',
          'Triển khai canary với Argo Rollouts và rollback tự động theo SLO (bài 66, 67).',
          'Viết hợp đồng API bằng OpenAPI + kiểm tra tương thích ngược trong CI.',
        ]),
      ],
      summary: [
        'Library giờ có kiến trúc có chủ đích: ranh giới được kiểm tra tự động, domain tách khỏi công nghệ, giao tiếp bất đồng bộ đáng tin cậy, và mỗi quyết định lớn có lý do và số liệu.',
        'Điều quan trọng nhất bạn mang theo: biết khi nào KHÔNG dùng (hexagonal cho CRUD, microservices sớm, CQRS/event sourcing mặc định) cũng quan trọng như biết cách dùng.',
        'Giai đoạn 11 (AI & hiện đại, tuỳ chọn): tích hợp mô hình ngôn ngữ vào ứng dụng Java với Spring AI.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
