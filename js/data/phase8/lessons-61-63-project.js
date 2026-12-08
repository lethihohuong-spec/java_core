(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 61 ───────────────────────── */
    61: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Phân biệt log, metric, trace và hiểu mỗi loại trả lời câu hỏi gì',
        'Cấu hình Micrometer và Actuator trong Spring Boot 4; tạo metric tuỳ chỉnh và observation',
        'Bật distributed tracing bằng OpenTelemetry (OTLP); lấy mẫu; liên kết log với trace (traceId)',
        'Nắm cardinality, chi phí lấy mẫu, truyền ngữ cảnh qua luồng bất đồng bộ và HTTP/Kafka',
      ],
      blocks: [
        h('1. Observability: ba trụ cột'),
        p('<strong>Quan sát được (observability)</strong> là khả năng hiểu <em>bên trong</em> hệ thống đang làm gì chỉ bằng dữ liệu nó phát ra, đặc biệt với những lỗi bạn chưa từng đoán trước. Ba loại tín hiệu:'),
        table(['Tín hiệu', 'Là gì', 'Trả lời câu hỏi', 'Ví dụ'], [
          ['<strong>Metric</strong>', 'Số đo tổng hợp theo thời gian (rẻ, nhỏ)', '"<em>Có</em> vấn đề không? Mức độ ra sao? Xu hướng thế nào?"', 'Số request/giây, tỷ lệ lỗi, p95, kích thước pool, heap'],
          ['<strong>Log</strong>', 'Sự kiện rời rạc có ngữ cảnh', '"<em>Chuyện gì đã xảy ra</em> ở thời điểm này?"', '"Không gửi được mail cho khoản mượn L1"'],
          ['<strong>Trace</strong>', 'Hành trình của MỘT request qua nhiều dịch vụ, chia thành các span có thời gian', '"<em>Chậm/hỏng ở đâu</em> trên đường đi?"', 'API → isbn-service (180 ms) → DB (12 ms) → Kafka'],
        ]),
        code(J`
Cảnh báo (metric): "tỷ lệ lỗi 5xx > 5%"  ──►  vào trace của một request lỗi: "span isbn-service mất 5 s rồi timeout"
                                          ──►  mở log cùng traceId: "ISBN service lỗi, dùng dữ liệu rút gọn"
`, { lang: 'text', title: 'Quy trình điều tra điển hình: metric → trace → log' }),
        tip('Khác với test (bài 59–60) chứng minh hệ thống đúng <em>trước</em> khi triển khai, quan sát cho bạn thấy hệ thống thực sự hành xử thế nào <em>sau</em> khi triển khai. Cả hai đều cần.'),

        h('2. Actuator, Micrometer: nền tảng metric'),
        p('<strong>Micrometer</strong> là "SLF4J của metric": API chung để ghi số đo, với nhiều <em>registry</em> xuất ra các hệ thống khác nhau (Prometheus, OTLP, Datadog…). Spring Boot Actuator tự cấu hình Micrometer và gắn sẵn rất nhiều metric.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
<dependency>
  <groupId>io.micrometer</groupId>
  <artifactId>micrometer-registry-prometheus</artifactId>             <!-- cần để endpoint /actuator/prometheus tồn tại -->
</dependency>
`, { lang: 'xml' }),
        code(J`
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus          # mặc định chỉ có "health" được mở qua HTTP
  metrics:
    distribution:
      percentiles-histogram:
        http.server.requests: true                       # xuất histogram để tính p95/p99 ở Prometheus (bài 62)
`, { lang: 'yaml' }),
        note('Ở Boot 4 có starter <code>spring-boot-starter-micrometer-metrics</code> (cho Micrometer Metrics) và <code>spring-boot-starter-opentelemetry</code> (cho OpenTelemetry); tài liệu không nêu rõ chúng kéo theo những thư viện nào, nên hãy kiểm tra bằng <code>./mvnw dependency:tree</code>. Một registry nằm trên classpath là đủ để Boot cấu hình nó. Các tên thuộc tính như <code>percentiles-histogram</code> nên đối chiếu phụ lục "Common Application Properties" của Boot 4.2.'),
        code(J`
curl http://localhost:8080/actuator/metrics                                     # danh sách tên metric
curl "http://localhost:8080/actuator/metrics/http.server.requests?tag=status:200"
curl http://localhost:8080/actuator/prometheus                                  # định dạng văn bản cho Prometheus
`, { lang: 'bash' }),
        table(['Metric tự có (nhóm)', 'Cho biết'], [
          ['<code>http.server.requests</code>, <code>http.client.requests</code>', 'Số lượng và thời gian request vào/ra, theo <code>uri</code>, <code>method</code>, <code>status</code>, <code>outcome</code>'],
          ['<code>jvm.*</code>', 'Bộ nhớ, GC, luồng (kể cả virtual threads), class đã nạp'],
          ['<code>system.*</code>, <code>process.*</code>, <code>disk.*</code>', 'CPU, uptime, ổ đĩa'],
          ['<code>jdbc.connections.*</code> (và metric của pool)', 'Số connection đang dùng/rảnh/tối đa: kiểm tra tên thật ở <code>/actuator/metrics</code> vì phụ thuộc phiên bản'],
          ['<code>hibernate.*</code>', 'Thống kê Hibernate: <strong>cần</strong> <code>hibernate.generate_statistics=true</code>'],
          ['<code>cache.*</code>', 'Số lần trúng/trượt cache (<code>cache.gets</code> với nhãn <code>result</code>, bài 44)'],
          ['<code>logback.events</code>', 'Số dòng log theo mức: tăng đột biến ERROR là tín hiệu sớm'],
          ['<code>application.started.time</code>, <code>application.ready.time</code>', 'Thời gian khởi động'],
          ['Kafka, RabbitMQ, executor, Tomcat (<code>tomcat.*</code> cần <code>server.tomcat.mbeanregistry.enabled=true</code>)', 'Metric của từng thành phần khi được bật'],
        ]),
        warn('<strong>Bảo vệ endpoint</strong> (bài 37, 47): <code>/actuator/prometheus</code> lộ nhiều thông tin vận hành. Mở trên cổng quản trị riêng (<code>management.server.port</code>) hoặc cho phép chỉ từ mạng của Prometheus; đừng công khai ra Internet. Nếu có Spring Security mà không tự định nghĩa <code>SecurityFilterChain</code>, mọi endpoint actuator trừ <code>/health</code> đã được khoá sẵn.'),

        h('3. Metric tuỳ chỉnh'),
        p('Metric kỹ thuật (CPU, heap) cho biết máy khoẻ không; <strong>metric nghiệp vụ</strong> cho biết <em>sản phẩm</em> khoẻ không: "mỗi phút có bao nhiêu khoản mượn?", "bao nhiêu khoản quá hạn?".'),
        code(J`
@Component
class LoanMetrics {

    private final Counter created;
    private final Timer borrowTimer;
    private final AtomicLong overdue = new AtomicLong();

    LoanMetrics(MeterRegistry registry) {
        this.created = Counter.builder("library.loans.created")
                .description("Số khoản mượn đã tạo")
                .register(registry);
        this.borrowTimer = Timer.builder("library.loans.borrow.duration")
                .description("Thời gian xử lý thao tác mượn")
                .publishPercentileHistogram()
                .register(registry);
        Gauge.builder("library.loans.overdue", overdue, AtomicLong::get)      // gauge = giá trị tức thời, lên xuống được
                .description("Số khoản mượn đang quá hạn")
                .register(registry);
    }

    void loanCreated() { created.increment(); }
    <T> T timeBorrow(Supplier<T> action) { return borrowTimer.record(action); }
    void setOverdue(long value) { overdue.set(value); }
}
`),
        table(['Loại', 'Dùng cho', 'Ví dụ'], [
          ['<strong>Counter</strong>', 'Giá trị chỉ tăng (đếm sự kiện)', 'Số khoản mượn, số lỗi'],
          ['<strong>Gauge</strong>', 'Giá trị tức thời lên xuống', 'Kích thước hàng đợi, số khoản quá hạn'],
          ['<strong>Timer</strong>', 'Thời lượng + số lần; có phân vị/histogram', 'Thời gian xử lý mượn'],
          ['<strong>DistributionSummary</strong>', 'Phân bố của một đại lượng không phải thời gian', 'Kích thước phản hồi, số mục mỗi đơn'],
        ]),
        warn('<strong>Gauge gọi DB mỗi lần được scrape</strong> (ví dụ <code>() -> loans.countOverdue()</code>) sẽ truy vấn database 4 lần/phút cho mỗi instance mãi mãi, và chậm có thể làm scrape hết thời gian. Hãy <em>cập nhật giá trị theo lịch</em> (<code>@Scheduled</code>, bài 57) vào <code>AtomicLong</code> như trên và để gauge chỉ đọc biến đó.'),
        h3('Cardinality: cạm bẫy đắt đỏ nhất của metric'),
        p('Mỗi tổ hợp giá trị nhãn (tag) tạo ra <strong>một chuỗi thời gian riêng</strong>. Nhãn nhận vô hạn giá trị làm bộ nhớ và chi phí của hệ thống metric bùng nổ.'),
        table(['Nhãn tốt (cardinality thấp, vài giá trị)', 'Nhãn tệ (cardinality cao, vô hạn)'], [
          ['<code>method</code>, <code>status</code>, <code>outcome</code>, <code>region</code>, <code>itemType</code>', '<code>userId</code>, <code>loanId</code>, <code>email</code>, URL đầy đủ có id, thông điệp lỗi'],
          ['<code>uri</code> dạng <em>mẫu</em>: <code>/api/items/{id}</code>', '<code>uri</code> dạng thật: <code>/api/items/3f2a-…</code> (mỗi id một chuỗi!)'],
        ]),
        note('Micrometer có hai loại khoá: <strong>low cardinality</strong> (đi vào cả metric và trace) và <strong>high cardinality</strong> (chỉ đi vào trace). Thông tin riêng từng request như <code>userId</code> chỉ được đặt ở loại high cardinality (mục 4), không bao giờ làm nhãn metric. Cũng đừng đặt dữ liệu cá nhân (PII) vào nhãn hay thuộc tính trace.'),

        h('4. Observation API: một lần ghi, ra cả metric lẫn trace'),
        p('Thay vì tự gọi riêng timer và tạo span, bạn mô tả <strong>một observation</strong>; các handler biến nó thành metric, span và log tuỳ cấu hình:'),
        code(J`
@Service
class LoanService {
    private final ObservationRegistry observations;
    LoanService(ObservationRegistry observations) { this.observations = observations; }

    LoanResponse borrow(UUID memberId, UUID itemId) {
        return Observation.createNotStarted("library.borrow", observations)
                .lowCardinalityKeyValue("channel", "api")                        // → metric VÀ trace
                .highCardinalityKeyValue("memberId", memberId.toString())         // → CHỈ trace
                .observe(() -> doBorrow(memberId, itemId));
    }
}
`),
        code(J`
// Cách khai báo bằng annotation
management:
  observations:
    annotations:
      enabled: true                       # cần thêm AspectJ: spring-boot-starter-aspectj

@Observed(name = "library.report", contextualName = "overdue-report")
public List<OverdueRow> overdueReport() { … }
`),
        ul([
          'Boot tự đăng ký các bean <code>ObservationPredicate</code>, <code>GlobalObservationConvention</code>, <code>ObservationFilter</code>, <code>ObservationHandler</code>; có <code>ObservationRegistryCustomizer</code> để tuỳ biến.',
          '<code>@Observed</code> hoạt động qua AOP (proxy: bẫy self-invocation của bài 22 áp dụng). <strong>Đừng gắn lên method đã được tự động đo</strong> (controller, <code>@Scheduled</code> có sẵn…) kẻo bị đo trùng.',
          'Thẻ chung cho mọi observation: <code>management.observations.key-values.region=asia-southeast</code>; tắt theo tiền tố: <code>management.observations.enable.spring.security=false</code>.',
        ]),

        h('5. Tracing với OpenTelemetry'),
        p('Một request đi qua nhiều dịch vụ. <strong>Trace</strong> gắn một <code>traceId</code> cho cả hành trình; mỗi bước là một <strong>span</strong> (có thời gian, thuộc tính, quan hệ cha–con). Dịch vụ truyền <code>traceId</code> cho dịch vụ sau qua header (chuẩn W3C <code>traceparent</code>).'),
        code(J`
GET /api/items (traceId=4bf9…)                            ← span gốc (Library API)       320 ms
 ├─ SELECT items … (JDBC)                                     ← span con                    12 ms
 ├─ GET isbn-service /books/…  (RestClient)                  ← span con                   180 ms
 │    └─ [isbn-service] GET /books/{isbn}                    ← span ở dịch vụ khác, CÙNG traceId
 └─ kafka send loan-events                                    ← span con                     4 ms
`, { lang: 'text' }),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-opentelemetry</artifactId>        <!-- tracing OTel + xuất qua OTLP -->
</dependency>
`, { lang: 'xml' }),
        code(J`
management:
  tracing:
    sampling:
      probability: 1.0                                  # MẶC ĐỊNH CHỈ LẤY 10% request; học/dev để 1.0 (100%)
  opentelemetry:
    tracing:
      export:
        otlp:
          endpoint: http://localhost:4318/v1/traces     # nơi nhận (OpenTelemetry Collector, Tempo, Jaeger…)
    resource-attributes:
      service.name: library-api                         # tên dịch vụ hiện trong công cụ trace
`, { lang: 'yaml' }),
        ul([
          '<strong>Lấy mẫu (sampling):</strong> Boot mặc định chỉ ghi <strong>10%</strong> request (<code>management.tracing.sampling.probability</code>). 100% cho học/dev; production thường 1–10% (hoặc lấy mẫu "đuôi" ở Collector: giữ mọi trace lỗi/chậm). Trace đầy đủ mọi request ở lưu lượng lớn rất tốn kém.',
          '<strong>OTLP</strong> (OpenTelemetry Protocol) là giao thức chuẩn gửi trace/metric/log tới <em>OpenTelemetry Collector</em> hoặc trực tiếp tới backend (Grafana Tempo, Jaeger, Zipkin…). Dùng chung <code>management.opentelemetry.otlp.endpoint</code> cho cả ba tín hiệu và ghi đè theo từng loại; các biến môi trường chuẩn <code>OTEL_*</code> cũng được ánh xạ sang thuộc tính (ví dụ <code>OTEL_TRACES_SAMPLER</code>, <code>OTEL_EXPORTER_OTLP_ENDPOINT</code>): xem phần OpenTelemetry của tài liệu Boot 4.2.',
          '<strong>Zipkin/Brave:</strong> có starter riêng <code>spring-boot-starter-zipkin</code> nếu bạn dùng Zipkin.',
          'Boot 4 đổi tên một số thuộc tính tracing (ví dụ <code>management.tracing.enabled</code> → <code>management.tracing.export.enabled</code>): dùng <code>spring-boot-properties-migrator</code> khi nâng cấp (bài 31).',
        ]),
        warn('<strong>Tracing là dữ liệu nhạy cảm:</strong> thuộc tính span có thể chứa tham số, URL, tên bảng. Đừng đưa mật khẩu, token, PII vào thuộc tính/baggage; kiểm soát ai xem được trace; đặt thời hạn lưu giữ.'),
        h3('Liên kết log với trace'),
        p('Khi Micrometer Tracing có mặt, Boot tự thêm <code>traceId</code> và <code>spanId</code> vào MDC và vào dòng log:'),
        code(J`
2026-12-04T09:30:01.123+07:00  INFO 4120 --- [library] [nio-8080-exec-3] [803B448A0489F84084905D3093480352-3425F23BB2432450] c.e.library.loan.LoanService : Loan created id=…
`, { lang: 'text', title: 'Dòng log có mã tương quan' }),
        code(J`
# Định dạng tương quan tuỳ chỉnh (có dấu cách cuối, cố ý)
logging.pattern.correlation=[§{spring.application.name:},%X{traceId:-},%X{spanId:-}]
logging.include-application-name=false
`, { lang: 'properties' }),
        ul([
          'Từ trace thấy một span chậm → copy <code>traceId</code> → tìm đúng các dòng log của request đó (bài 62 làm việc này trong Grafana). Từ một dòng log lỗi → nhảy sang trace.',
          '<strong>Bạn không còn cần <code>RequestIdFilter</code> thủ công</strong> (bài 37) nếu đã có tracing: <code>traceId</code> thay vai trò <code>requestId</code> và tự đi xuyên các dịch vụ. Có thể trả <code>traceId</code> trong header phản hồi/<code>ProblemDetail</code> để người dùng báo lỗi.',
        ]),

        h('6. Truyền ngữ cảnh: nơi trace hay bị đứt'),
        table(['Chỗ', 'Vấn đề', 'Cách xử lý'], [
          ['<strong>HTTP client</strong>', 'Client tự tạo không truyền header trace', 'Dựng client từ <code>RestClient.Builder</code>/<code>WebClient.Builder</code> do Boot cấu hình (bài 51)'],
          ['<strong><code>@Async</code> / executor</strong>', 'ThreadLocal (MDC, trace) không sang luồng mới', '<code>spring.task.execution.propagate-context=true</code> cho executor tự cấu hình; hoặc bean <code>ContextPropagatingTaskDecorator</code> cho executor tự tạo'],
          ['<strong>Reactive</strong> (bài 53)', 'Ngữ cảnh nằm trong Reactor Context', '<code>spring.reactor.context-propagation=auto</code>'],
          ['<strong>Kafka/RabbitMQ</strong>', 'Trace phải đi trong header tin nhắn', 'Bật observation của template/listener (thuộc tính như <code>spring.kafka.template.observation-enabled</code>, <code>spring.kafka.listener.observation-enabled</code>: kiểm tra tên trong tài liệu Boot 4.2) để trace nối producer ↔ consumer'],
          ['<strong>JDBC</strong>', 'Không có sẵn span cho từng câu SQL', 'Dùng dự án <em>datasource-micrometer</em> (có starter Spring Boot) để thêm span/metric cho truy vấn'],
          ['<strong>Virtual threads</strong> (bài 58)', 'MDC/ThreadLocal vẫn theo luồng nhưng rẻ hơn nhiều khi chuyển', 'Vẫn dùng cơ chế truyền ngữ cảnh ở trên khi chuyển giữa các luồng'],
        ]),

        h('7. Chạy thử toàn bộ ngăn xếp cục bộ'),
        code(J`
# Một container "tất cả trong một" cho học tập: OTLP receiver + Prometheus + Loki + Tempo + Grafana
docker run -p 3000:3000 -p 4317:4317 -p 4318:4318 --rm -ti grafana/otel-lgtm
# Grafana: http://localhost:3000   (đăng nhập mặc định ghi trong trang của image; chỉ dùng cho máy học)
# OTLP HTTP: http://localhost:4318      OTLP gRPC: http://localhost:4317
`, { lang: 'bash' }),
        note('Image <code>grafana/otel-lgtm</code> gói sẵn OpenTelemetry Collector, Prometheus, Loki, Tempo và Grafana, rất tiện để thử trace trên máy cá nhân. Cổng và hành vi cụ thể hãy xem README của image, và đừng dùng nó cho môi trường thật. Bài 62 dựng từng thành phần riêng để bạn hiểu từng phần.'),
        h3('Kiểm thử metric'),
        code(J`
@Test
void borrowIncrementsCounter() {
    var registry = new SimpleMeterRegistry();                         // registry trong bộ nhớ, không cần Spring
    var metrics = new LoanMetrics(registry);

    metrics.loanCreated();
    metrics.loanCreated();

    assertThat(registry.get("library.loans.created").counter().count()).isEqualTo(2.0);
}
`),
        tip('Kiểm thử <em>cái được đo</em> (counter tăng đúng lúc), không kiểm thử Micrometer. Với tracing, module test <code>spring-boot-micrometer-tracing-test</code> cung cấp công cụ cho test; hãy đối chiếu tài liệu Boot 4.2.'),
      ],
      summary: [
        'Metric (có vấn đề không?), trace (ở đâu?), log (chuyện gì?): dùng cùng nhau, nối bằng <code>traceId</code>.',
        'Micrometer + Actuator: <code>/actuator/prometheus</code> cần <code>micrometer-registry-prometheus</code> và phải mở exposure; metric nghiệp vụ bằng Counter/Gauge/Timer; gauge không gọi DB mỗi lần scrape.',
        'Cardinality: nhãn phải có ít giá trị; <code>userId</code>/<code>loanId</code> chỉ đặt làm high-cardinality của trace.',
        'Observation API ghi một lần ra cả metric và trace; <code>@Observed</code> cần <code>management.observations.annotations.enabled=true</code> + AspectJ.',
        'OpenTelemetry (<code>spring-boot-starter-opentelemetry</code>, OTLP); lấy mẫu mặc định 10%; log tự có <code>traceId</code>/<code>spanId</code>; coi chừng đứt trace ở async, client tự tạo, tin nhắn.',
      ],
      exercises: [
        { title: 'Metric nghiệp vụ', desc: 'Thêm <code>library.loans.created</code> (Counter), <code>library.loans.borrow.duration</code> (Timer có histogram) và <code>library.loans.overdue</code> (Gauge cập nhật theo lịch). Mở <code>/actuator/prometheus</code> và tìm chúng; tạo vài khoản mượn và quan sát số đếm.', hint: 'Tên metric chấm ở Micrometer thành gạch dưới ở Prometheus (<code>library_loans_created_total</code>).' },
        { title: 'Săn nhãn cardinality cao', desc: 'Cố tình dùng <code>loanId</code> làm nhãn metric, tạo 5.000 khoản mượn và đếm số chuỗi thời gian trong <code>/actuator/prometheus</code>. Sau đó chuyển sang high-cardinality của observation và đếm lại.', hint: 'Đếm dòng: <code>curl -s …/actuator/prometheus | grep -c library_loans</code>.' },
        { title: 'Trace đầu-cuối', desc: 'Chạy <code>grafana/otel-lgtm</code>, bật tracing 100%, gọi <code>GET /api/items/{id}</code> có tra isbn-service. Tìm trace trong Grafana (Tempo), xác nhận có span HTTP đi và span ở isbn-service cùng <code>traceId</code>. Đối chiếu <code>traceId</code> với dòng log.', hint: 'Cả hai dịch vụ cần cùng cấu hình OTLP; client HTTP phải dựng từ builder của Boot.' },
        { title: 'Đứt trace ở @Async', desc: 'Gọi một method <code>@Async</code> và quan sát trace/log bị mất <code>traceId</code>. Bật <code>spring.task.execution.propagate-context=true</code> và xác nhận trace liền lại.', hint: 'Với executor tự tạo, dùng bean <code>ContextPropagatingTaskDecorator</code>.' },
      ],
      quiz: [
        { q: 'Câu hỏi nào metric trả lời tốt nhất?', options: ['Dòng code nào gây lỗi?', 'Tỷ lệ lỗi 5xx hiện tại và xu hướng của nó là bao nhiêu?', 'Giá trị biến X trong request cụ thể?', 'Ai là tác giả commit?'], answer: 1, explain: 'Metric là số đo tổng hợp theo thời gian; chi tiết từng request nằm ở trace/log.' },
        { q: 'Vì sao <code>loanId</code> không được làm nhãn (tag) của metric?', options: ['Nó quá dài', 'Mỗi giá trị tạo một chuỗi thời gian mới: cardinality bùng nổ làm hệ thống metric quá tải', 'Micrometer không cho phép chuỗi', 'Prometheus không đọc UUID'], answer: 1, explain: 'Chỉ đặt giá trị riêng từng request ở high-cardinality key của trace.' },
        { q: 'Mặc định Spring Boot lấy mẫu bao nhiêu phần trăm request cho tracing?', options: ['100%', '10%', '1%', '0%'], answer: 1, explain: 'Chỉnh bằng <code>management.tracing.sampling.probability</code>; dev thường để 1.0.' },
        { q: 'Vì sao gauge gọi thẳng truy vấn DB mỗi lần được đọc là xấu?', options: ['Gauge không hỗ trợ lambda', 'Mỗi lần Prometheus scrape lại truy vấn DB: tải thừa liên tục và có thể làm scrape chậm/hết thời gian', 'Gauge chỉ nhận số nguyên', 'Gây rò rỉ bộ nhớ'], answer: 1, explain: 'Cập nhật theo lịch vào AtomicLong rồi để gauge đọc biến đó.' },
      ],
    },

    /* ───────────────────────── BÀI 62 ───────────────────────── */
    62: {
      time: '140 phút', level: 'Nâng cao',
      goals: [
        'Dựng Prometheus + Grafana + Loki bằng Docker Compose và nối với ứng dụng Spring Boot',
        'Viết PromQL cơ bản cho RED (Rate, Errors, Duration) và các chỉ số JVM/pool',
        'Thiết kế dashboard và cảnh báo (alert) theo triệu chứng người dùng cảm nhận',
        'Thu thập log tập trung với Loki: nhãn, LogQL, liên kết với trace',
      ],
      blocks: [
        h('1. Bức tranh tổng thể'),
        code(J`
 ┌──────────────┐  /actuator/prometheus   ┌──────────────┐          ┌──────────────┐
 │ Library API  │◄──── scrape (kéo) ──────│  Prometheus  │◄─query───│   Grafana    │ biểu đồ, dashboard
 │ (Spring Boot)│                         │ (kho metric) │          │              │◄── log ── Loki
 │              │──── OTLP traces ───────►  Collector/Tempo ────────►              │◄── trace ─ Tempo
 │              │──── log (JSON, stdout) ──► Alloy/appender ──► Loki (kho log)
 └──────────────┘                         └──────┬───────┘
                                                 └─ luật cảnh báo ──► Alertmanager ──► Slack / email / PagerDuty
`, { lang: 'text' }),
        table(['Thành phần', 'Vai trò', 'Cổng thường dùng'], [
          ['<strong>Prometheus</strong>', 'Định kỳ <em>kéo</em> (scrape) metric từ các endpoint; lưu chuỗi thời gian; ngôn ngữ truy vấn PromQL; đánh giá luật cảnh báo', '9090'],
          ['<strong>Grafana</strong>', 'Hiển thị: dashboard, khám phá, cảnh báo; nối nhiều nguồn dữ liệu', '3000'],
          ['<strong>Loki</strong>', 'Kho log nhẹ, chỉ lập chỉ mục theo <em>nhãn</em> (không lập chỉ mục toàn văn)', '3100'],
          ['<strong>Alertmanager</strong>', 'Gom, chống trùng, định tuyến cảnh báo tới kênh nhận', '9093'],
        ]),

        h('2. Docker Compose cho môi trường quan sát'),
        code(J`
services:
  prometheus:
    image: prom/prometheus:latest                     # production: ghim phiên bản cụ thể
    ports: ["9090:9090"]
    volumes:
      - ./observability/prometheus.yml:/etc/prometheus/prometheus.yml
      - ./observability/alerts.yml:/etc/prometheus/alerts.yml
    extra_hosts:
      - "host.docker.internal:host-gateway"           # để container thấy ứng dụng chạy trên máy host (Linux; Docker Desktop đã có sẵn)

  loki:
    image: grafana/loki:3.7.0                         # phiên bản theo tài liệu Loki lúc viết; dùng bản mới nhất bạn đã kiểm tra
    ports: ["3100:3100"]

  grafana:
    image: grafana/grafana:latest
    ports: ["3000:3000"]
    volumes:
      - ./observability/grafana/provisioning:/etc/grafana/provisioning     # nguồn dữ liệu & dashboard được dựng sẵn
    depends_on: [prometheus, loki]
`, { lang: 'yaml', title: 'compose.observability.yaml' }),
        code(J`
# observability/prometheus.yml
global:
  scrape_interval: 15s                                # mặc định là 1 phút

rule_files:
  - /etc/prometheus/alerts.yml

scrape_configs:
  - job_name: library-api
    metrics_path: /actuator/prometheus                # mặc định là /metrics nên PHẢI ghi đè
    static_configs:
      - targets: ["host.docker.internal:8080"]        # ứng dụng chạy trên máy host
        labels:
          env: dev
`, { lang: 'yaml', title: 'prometheus.yml' }),
        code(J`
# observability/grafana/provisioning/datasources/datasources.yml
apiVersion: 1
datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090                       # trong mạng Docker: dùng TÊN dịch vụ, không phải localhost
    isDefault: true
  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
`, { lang: 'yaml', title: 'Dựng sẵn nguồn dữ liệu cho Grafana' }),
        ul([
          '<strong>Prometheus kéo, ứng dụng không đẩy.</strong> Điều này nghĩa Prometheus phải <em>với tới</em> endpoint của ứng dụng; trong Kubernetes dùng service discovery thay cho <code>static_configs</code> (bài 67).',
          'Trong mạng Docker các container gọi nhau bằng <strong>tên dịch vụ</strong> (<code>http://loki:3100</code>), không phải <code>localhost</code>; ứng dụng chạy ngoài Docker thì dùng <code>host.docker.internal</code>.',
          '<strong>Provisioning</strong> (đặt cấu hình bằng file) giúp Grafana dựng được từ đầu theo cách lặp lại: nguồn dữ liệu, dashboard, cảnh báo nằm trong Git thay vì bấm chuột.',
          'Các cổng và image ở đây dùng cho phát triển. Production cần lưu trữ bền vững (volume), bảo mật truy cập, và cấu hình hạn lưu giữ.',
        ]),
        warn('Hãy kiểm tra Prometheus đang <strong>scrape thành công</strong>: mở <code>http://localhost:9090/targets</code> và xem trạng thái <code>UP</code>. Nếu <code>DOWN</code>, nguyên nhân thường là: chưa mở <code>prometheus</code> trong <code>management.endpoints.web.exposure.include</code>, sai cổng/đường dẫn, hoặc container không với tới máy host.'),

        h('3. PromQL: truy vấn metric'),
        p('Phương pháp <strong>RED</strong> cho dịch vụ nhận request: <strong>R</strong>ate (tốc độ), <strong>E</strong>rrors (lỗi), <strong>D</strong>uration (thời gian phản hồi). Phương pháp <strong>USE</strong> cho tài nguyên (pool, CPU, bộ nhớ): <strong>U</strong>tilization, <strong>S</strong>aturation, <strong>E</strong>rrors.'),
        code(J`
# Rate: số request mỗi giây, theo từng endpoint (uri dạng mẫu)
sum by (uri) (rate(http_server_requests_seconds_count[5m]))

# Errors: tỷ lệ phản hồi 5xx
sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
  / sum(rate(http_server_requests_seconds_count[5m]))

# Duration: p95 (cần bật percentiles-histogram cho http.server.requests, bài 61)
histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket[5m])))

# Thời gian trung bình
rate(http_server_requests_seconds_sum[5m]) / rate(http_server_requests_seconds_count[5m])

# Metric nghiệp vụ (bài 61): khoản mượn mỗi phút
rate(library_loans_created_total[5m]) * 60
`, { lang: 'text', title: 'PromQL cho RED' }),
        ul([
          '<code>rate(x[5m])</code> tính tốc độ tăng mỗi giây của counter trong cửa sổ 5 phút; <strong>luôn dùng <code>rate</code> với counter</strong>, đừng vẽ giá trị thô (nó chỉ tăng).',
          '<code>sum by (uri)</code> gộp các chuỗi theo nhãn; <code>histogram_quantile</code> tính phân vị từ các bucket histogram.',
          '<strong>Đừng dùng trung bình để nói về trải nghiệm người dùng</strong>: 1% request rất chậm bị trung bình che giấu. Nhìn p95/p99.',
          'Tên metric thật nằm ở <code>/actuator/prometheus</code>: tên Micrometer chấm (<code>http.server.requests</code>) thành gạch dưới và thêm hậu tố (<code>_seconds_count</code>, <code>_bucket</code>…). Với JVM/pool/cache, hãy đọc tên thật ở đó thay vì đoán (ví dụ metric pool kết nối khác nhau giữa các phiên bản).',
        ]),
        code(J`
# Một vài truy vấn tài nguyên (kiểm tra tên thật ở /actuator/prometheus của bạn)
jvm_memory_used_bytes{area="heap"} / jvm_memory_max_bytes{area="heap"}       # độ đầy heap
rate(jvm_gc_pause_seconds_sum[5m])                                           # thời gian GC mỗi giây
jvm_threads_live_threads                                                     # số luồng
`, { lang: 'text' }),

        h('4. Dashboard và cảnh báo'),
        h3('Dashboard: kể một câu chuyện'),
        ul([
          '<strong>Hàng trên cùng: sức khoẻ tổng thể</strong> (RED): request/giây, tỷ lệ lỗi, p95, kèm ngưỡng SLO.',
          '<strong>Hàng giữa: phụ thuộc</strong>: thời gian gọi isbn-service, Kafka lag, DB, cache hit ratio.',
          '<strong>Hàng dưới: tài nguyên</strong>: heap, GC, luồng, pool kết nối, CPU.',
          '<strong>Nghiệp vụ</strong>: khoản mượn mỗi phút, số quá hạn: bất thường nghiệp vụ nhiều khi là tín hiệu sớm nhất.',
          'Quản lý dashboard <strong>dưới dạng code</strong> (file JSON được provisioning) và review như code.',
        ]),
        h3('Cảnh báo: dựa trên triệu chứng, không dựa trên nguyên nhân'),
        code(J`
# observability/alerts.yml
groups:
  - name: library-api
    rules:
      - alert: HighErrorRate
        expr: |
          sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
            / sum(rate(http_server_requests_seconds_count[5m])) > 0.05
        for: 5m                                          # phải kéo dài 5 phút mới báo: tránh báo vì nhiễu thoáng qua
        labels: { severity: page }
        annotations:
          summary: "Tỷ lệ lỗi 5xx trên 5% trong 5 phút"
          runbook: "https://wiki.example.com/runbooks/library-high-error-rate"

      - alert: SlowRequests
        expr: histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket[5m]))) > 0.5
        for: 10m
        labels: { severity: ticket }
        annotations:
          summary: "p95 vượt 500 ms trong 10 phút"

      - alert: InstanceDown
        expr: up{job="library-api"} == 0
        for: 2m
        labels: { severity: page }
        annotations:
          summary: "Không scrape được instance (đã sập hoặc mất mạng)"
`, { lang: 'yaml' }),
        table(['Nên cảnh báo', 'Không nên'], [
          ['<strong>Triệu chứng người dùng cảm nhận</strong>: lỗi tăng, chậm, không phục vụ được, SLO sắp cạn', 'Nguyên nhân tiềm tàng: "CPU 80%", "heap 70%" (có khi hoàn toàn bình thường)'],
          ['Có <strong>runbook</strong> kèm theo: thấy cảnh báo này thì làm gì', 'Cảnh báo không ai biết xử lý'],
          ['Có điều kiện <code>for</code> để tránh nhiễu', 'Cảnh báo bật tắt liên tục: người ta học cách phớt lờ ("alert fatigue")'],
          ['Phân mức: <strong>page</strong> (đánh thức người) chỉ cho thứ cần hành động ngay; còn lại là <strong>ticket</strong>', 'Mọi thứ đều "page"'],
        ]),
        note('<strong>SLI/SLO</strong>: SLI là chỉ số đo chất lượng (tỷ lệ request thành công, p95); SLO là mục tiêu (99,5% request thành công trong 30 ngày). Phần còn lại cho phép lỗi là <strong>ngân sách lỗi (error budget)</strong>: cảnh báo khi đốt ngân sách quá nhanh là cách cảnh báo có ý nghĩa nhất. Alertmanager (cổng 9093) gom, chống trùng và định tuyến cảnh báo tới Slack/email/PagerDuty.'),

        h('5. Log tập trung với Loki'),
        p('Nhiều instance, nhiều dịch vụ, container chết là mất log nếu chỉ ghi file cục bộ. Log cần được <strong>thu gom về một nơi</strong> tìm kiếm được. Nguyên tắc 12-factor (bài 32, 37): ứng dụng ghi log ra <strong>stdout</strong>, hạ tầng thu gom.'),
        code(J`
logging:
  structured:
    format:
      console: ecs                              # log JSON có cấu trúc (bài 37): dễ lọc theo trường trong Loki
`, { lang: 'yaml' }),
        table(['Cách đưa log vào Loki', 'Ghi chú'], [
          ['<strong>Grafana Alloy</strong> đọc log của container/file rồi đẩy sang Loki', 'Cách được tài liệu Loki hiện hành dùng trong ví dụ Docker; (promtail là công cụ cũ hơn, nên kiểm tra tình trạng hỗ trợ)'],
          ['<strong>Logback appender</strong> (ví dụ <code>loki-logback-appender</code>) đẩy trực tiếp tới <code>http://loki:3100/loki/api/v1/push</code>', 'Đơn giản cho dự án nhỏ; ứng dụng phụ thuộc Loki sống (cần bộ đệm/retry)'],
          ['<strong>Nền tảng</strong> (Kubernetes + agent thu gom DaemonSet)', 'Phổ biến ở production (bài 67)'],
        ]),
        warn('<strong>Nhãn Loki phải ít giá trị</strong> (<code>app</code>, <code>env</code>, <code>level</code>, <code>job</code>). <strong>Đừng dùng <code>traceId</code>, <code>requestId</code>, <code>userId</code> làm nhãn</strong>: chúng có vô hạn giá trị và phá vỡ hiệu năng của Loki (cùng bài học cardinality của metric). Những thứ đó nằm trong <em>nội dung</em> dòng log, tìm bằng bộ lọc.'),
        code(J`
# LogQL
{app="library-api", env="dev"}                                   # chọn luồng log theo nhãn
{app="library-api"} |= "ERROR"                                   # chứa chuỗi ERROR
{app="library-api"} | json | level="ERROR"                       # phân tích JSON rồi lọc theo trường
{app="library-api"} | json | traceId="803B448A0489F84084905D3093480352"     # TÌM theo traceId (trong nội dung, không phải nhãn)
sum(count_over_time({app="library-api"} |= "ERROR" [5m]))        # số dòng lỗi trong 5 phút (vẽ biểu đồ)
`, { lang: 'text' }),
        ul([
          '<strong>Liên kết log ↔ trace trong Grafana:</strong> cấu hình <em>derived field</em> trên nguồn dữ liệu Loki để biến <code>traceId</code> trong dòng log thành liên kết mở thẳng trace ở Tempo (và ngược lại).',
          '<strong>Không log dữ liệu nhạy cảm</strong> (bài 37): log tập trung được nhiều người xem và lưu lâu; đặt hạn lưu giữ và quyền truy cập.',
          '<strong>Đo chi phí:</strong> khối lượng log tăng theo lưu lượng; log mức DEBUG ở production là lý do phổ biến khiến hoá đơn tăng vọt.',
        ]),
        tip('Quy trình điều tra: dashboard cho thấy p95 tăng lúc 09:30 → bấm khoảng thời gian đó sang Loki lọc <code>level=ERROR</code> → lấy <code>traceId</code> → mở trace trong Tempo thấy span <code>isbn-service</code> chậm → kết luận nguyên nhân trong vài phút thay vì vài giờ.'),
      ],
      summary: [
        'Prometheus kéo metric từ <code>/actuator/prometheus</code>; Grafana hiển thị; Loki lưu log; Alertmanager định tuyến cảnh báo. Provisioning đặt cấu hình thành file.',
        'PromQL: <code>rate</code> cho counter, <code>sum by</code>, <code>histogram_quantile</code> cho p95; RED cho dịch vụ, USE cho tài nguyên.',
        'Dashboard kể chuyện (RED → phụ thuộc → tài nguyên → nghiệp vụ); cảnh báo theo triệu chứng, có <code>for</code>, có runbook, phân mức page/ticket.',
        'Log: JSON ra stdout, thu gom vào Loki; nhãn ít giá trị, traceId nằm trong nội dung; liên kết log ↔ trace.',
      ],
      exercises: [
        { title: 'Dựng ngăn xếp quan sát', desc: 'Viết <code>compose.observability.yaml</code>, <code>prometheus.yml</code> và datasource provisioning. Khởi động, kiểm tra <code>/targets</code> báo <code>UP</code>, và vẽ biểu đồ request/giây trong Grafana (Explore).', hint: 'Nếu <code>DOWN</code>: kiểm tra exposure <code>prometheus</code> và địa chỉ <code>host.docker.internal</code>.' },
        { title: 'Dashboard RED', desc: 'Tạo dashboard có ba panel: request/giây theo <code>uri</code>, tỷ lệ lỗi 5xx và p95. Dùng một công cụ tải (<code>hey</code>) để tạo lưu lượng và cố tình tạo lỗi (endpoint ném 500) để thấy tỷ lệ lỗi tăng.', hint: 'Bật <code>percentiles-histogram</code> cho <code>http.server.requests</code> trước khi vẽ p95.' },
        { title: 'Cảnh báo có ý nghĩa', desc: 'Thêm luật <code>HighErrorRate</code> và <code>InstanceDown</code>; gây lỗi và tắt ứng dụng để xem cảnh báo chuyển <code>Pending</code> rồi <code>Firing</code> trong giao diện Prometheus. Viết một runbook ngắn (5–8 dòng) cho mỗi cảnh báo.', hint: 'Giao diện <code>http://localhost:9090/alerts</code>.' },
        { title: 'Log vào Loki và nhảy sang trace', desc: 'Đưa log JSON của ứng dụng vào Loki (Alloy hoặc appender). Viết truy vấn LogQL tìm các dòng lỗi và lọc theo <code>traceId</code>; sau đó mở trace tương ứng (bài 61).', hint: 'Đặt <code>traceId</code> trong nội dung log, không làm nhãn.' },
      ],
      quiz: [
        { q: 'Vì sao dùng <code>rate()</code> với counter trong PromQL?', options: ['Để làm tròn số', 'Counter chỉ tăng; <code>rate</code> cho tốc độ thay đổi mỗi giây — thứ có ý nghĩa để theo dõi', 'Để tắt cảnh báo', 'Bắt buộc theo cú pháp'], answer: 1, explain: 'Giá trị thô của counter chỉ tăng dần, không cho biết hiện tại nhanh hay chậm.' },
        { q: 'Nên cảnh báo dựa trên điều gì?', options: ['Mọi metric vượt 70%', 'Triệu chứng người dùng cảm nhận (lỗi, chậm, không phục vụ), có runbook và điều kiện thời gian', 'Số dòng code', 'Ngẫu nhiên'], answer: 1, explain: 'Cảnh báo theo nguyên nhân tiềm tàng gây ồn và dẫn tới alert fatigue.' },
        { q: 'Vì sao <code>traceId</code> không nên là nhãn của Loki?', options: ['Quá dài', 'Vô hạn giá trị làm hỏng hiệu năng/chi phí lập chỉ mục của Loki; hãy lọc trong nội dung dòng log', 'Loki không hỗ trợ chuỗi', 'Prometheus cấm'], answer: 1, explain: 'Nhãn phải có cardinality thấp.' },
        { q: 'Trong Docker Compose, Grafana nên trỏ tới Prometheus bằng địa chỉ nào?', options: ['<code>http://localhost:9090</code>', '<code>http://prometheus:9090</code> (tên dịch vụ trong mạng Docker)', '<code>http://127.0.0.1</code>', 'Địa chỉ IP công cộng'], answer: 1, explain: '<code>localhost</code> bên trong container là chính container đó.' },
      ],
    },

    /* ───────────────────────── BÀI 63 ───────────────────────── */
    63: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Có phương pháp điều tra sự cố hiệu năng: quan sát → giả thuyết → đo → kết luận',
        'Ghi và phân tích Java Flight Recorder (JFR); biết các tính năng JFR mới của JDK 25',
        'Lấy và đọc thread dump (kể cả virtual threads) và heap dump; tìm deadlock, rò rỉ bộ nhớ, cạn pool',
        'Dùng jcmd, jstat, NMT một cách an toàn trên môi trường thật và container',
      ],
      blocks: [
        h('1. Phương pháp, không đoán mò'),
        p('Khi hệ thống chậm hay hỏng, phản xạ tai hại nhất là <em>đoán rồi sửa</em>. Quy trình đúng:'),
        ol([
          '<strong>Quan sát triệu chứng</strong> bằng metric (bài 61–62): CPU? heap? p99? tỷ lệ lỗi? pool? bắt đầu từ lúc nào, sau thay đổi nào?',
          '<strong>Phân loại</strong> vào một nhóm (bảng dưới) để biết công cụ nào dùng.',
          '<strong>Đặt giả thuyết</strong> cụ thể có thể kiểm chứng.',
          '<strong>Thu thập bằng chứng</strong> bằng công cụ đúng (thread dump, JFR, heap dump, trace).',
          '<strong>Xác nhận</strong> nguyên nhân (tái hiện được) rồi mới sửa; <strong>đo lại</strong> sau khi sửa.',
        ]),
        table(['Triệu chứng', 'Giả thuyết thường gặp', 'Công cụ đầu tiên'], [
          ['<strong>CPU cao</strong>', 'Vòng lặp nóng, regex/JSON nặng, GC quá nhiều, serialization', 'JFR (method profiling), thread dump nhiều lần'],
          ['<strong>Độ trễ cao, CPU thấp</strong>', 'Đang <em>chờ</em>: DB chậm, API ngoài, khoá, cạn connection pool, hết luồng', 'Trace (bài 61), thread dump (luồng đang chờ ở đâu?), metric pool'],
          ['<strong>Bộ nhớ tăng dần</strong>', 'Rò rỉ: static map, listener, ThreadLocal, cache không giới hạn (bài 21)', 'Histogram lớp (<code>GC.class_histogram</code>), heap dump'],
          ['<strong><code>OutOfMemoryError</code></strong>', 'Rò rỉ, heap quá nhỏ, kết quả truy vấn quá lớn, direct memory', 'Heap dump tự động khi OOM, log GC'],
          ['<strong>Ứng dụng đứng, không phản hồi</strong>', 'Deadlock, tất cả luồng bị chặn, cạn pool', 'Thread dump'],
          ['<strong>Dừng-theo-chu-kỳ (pause)</strong>', 'GC pause dài', 'Log GC (<code>-Xlog:gc</code>), JFR (sự kiện GC)'],
          ['<strong>Khởi động chậm</strong>', 'Quét class, khởi tạo bean, DB migration', 'Log khởi động, <code>application.started.time</code>, JFR'],
        ]),
        warn('<strong>Đo ở môi trường giống thật.</strong> Hiệu năng trên máy bạn với dữ liệu 100 dòng không nói gì về production. Đồng thời, mỗi công cụ chẩn đoán đều có <em>chi phí</em> và <em>rủi ro</em> (đặc biệt heap dump): đọc kỹ mục 6 trước khi chạy trên hệ thống thật.'),

        h('2. Công cụ nền: jcmd'),
        p('<code>jcmd</code> là công cụ dòng lệnh đa năng đi kèm JDK để gửi lệnh chẩn đoán tới một JVM đang chạy. Tài liệu JDK khuyến nghị dùng <strong>jcmd</strong> thay cho <code>jmap</code>, <code>jstack</code>, <code>jinfo</code> (được coi là thử nghiệm). Nó phải chạy <strong>cùng máy và cùng người dùng</strong> với JVM mục tiêu.'),
        code(J`
jcmd                                         # liệt kê các tiến trình Java và pid
jcmd <pid> help                              # liệt kê lệnh khả dụng cho tiến trình đó
jcmd <pid> VM.flags                          # cờ JVM đang dùng
jcmd <pid> VM.info
jcmd <pid> GC.heap_info                      # tình trạng heap
jcmd <pid> GC.class_histogram | head -30     # đếm object theo lớp: lớp nào chiếm nhiều nhất?
jstat -gcutil <pid> 1000                     # thống kê GC mỗi giây (cột O = % đầy của old gen; FGC = số lần full GC)
`, { lang: 'bash' }),

        h('3. Thread dump: ảnh chụp mọi luồng'),
        code(J`
jcmd <pid> Thread.print              # in thread dump ra màn hình (thêm -l để thấy khoá java.util.concurrent)
jcmd <pid> Thread.print -l > t1.txt  # LẤY 3 BẢN cách nhau 5–10 giây rồi so sánh: một bản không đủ

# Virtual threads (bài 19, 58): thread dump thường KHÔNG liệt kê chúng; dùng dạng ghi ra file (kiểm tra cú pháp ở tài liệu jcmd của JDK bạn)
jcmd <pid> Thread.dump_to_file -format=json threads.json

# Linux: tín hiệu cũng in thread dump ra stdout của tiến trình:   kill -QUIT <pid>
# Windows: Ctrl+Break trong cửa sổ chạy ứng dụng
curl http://localhost:8080/actuator/threaddump        # nếu đã mở endpoint threaddump (NHẠY CẢM, bài 37)
`, { lang: 'bash' }),
        code(J`
"http-nio-8080-exec-12" #52 prio=5 tid=0x… nid=0x… waiting on condition
   java.lang.Thread.State: WAITING (parking)
        at jdk.internal.misc.Unsafe.park(Native Method)
        - parking to wait for  <0x0000000712a3b4c0> (a java.util.concurrent.locks.AbstractQueuedSynchronizer$ConditionObject)
        at com.zaxxer.hikari.util.ConcurrentBag.borrow(ConcurrentBag.java:151)
        at com.zaxxer.hikari.pool.HikariPool.getConnection(HikariPool.java:180)
        at org.hibernate.engine.jdbc.connections.internal.DatasourceConnectionProviderImpl.getConnection(…)
        at com.example.library.loan.LoanService.borrow(LoanService.java:44)
`, { lang: 'text', title: 'Một luồng đang chờ lấy connection DB' }),
        table(['Trạng thái luồng', 'Ý nghĩa', 'Điều cần để ý'], [
          ['<code>RUNNABLE</code>', 'Đang chạy (hoặc đang đọc socket: có thể là chờ I/O)', 'Nhiều luồng RUNNABLE ở cùng một hàm = điểm nóng CPU'],
          ['<code>BLOCKED</code>', 'Chờ vào khối <code>synchronized</code>', 'Tìm luồng đang <em>giữ</em> khoá ("locked &lt;0x…&gt;") và nó đang làm gì'],
          ['<code>WAITING</code> / <code>TIMED_WAITING</code>', 'Chờ (park, sleep, wait, I/O có timeout)', 'Hàng loạt luồng chờ cùng một chỗ (HikariPool.getConnection, một khoá, một cuộc gọi HTTP) = nút thắt'],
        ]),
        ul([
          '<strong>Deadlock</strong>: JVM tự phát hiện và in ở cuối dump: <em>"Found one Java-level deadlock"</em> kèm hai luồng và khoá chúng giữ/chờ (bài 18).',
          '<strong>Cạn connection pool</strong>: hàng chục luồng <code>http-nio-*-exec</code> cùng <code>WAITING</code> ở <code>HikariPool.getConnection</code> (như ví dụ), trong khi vài luồng đang giữ connection và làm việc chậm (hoặc <em>quên đóng</em>, hoặc gọi API ngoài trong transaction, bài 41).',
          '<strong>Lấy nhiều bản cách nhau vài giây</strong>: luồng "đứng" cùng một chỗ qua các bản là thủ phạm; còn luồng thay đổi chỉ là đang làm việc bình thường.',
          'Dump thường rất dài; tìm theo tên gói của bạn (<code>com.example</code>) và theo hàm lặp lại nhiều lần.',
        ]),

        h('4. Java Flight Recorder (JFR)'),
        p('<strong>JFR</strong> là bộ ghi sự kiện tích hợp trong JVM với chi phí rất thấp, đủ để bật <em>ngay cả ở production</em>. Nó ghi: mẫu stack (method profiling), cấp phát bộ nhớ, GC, khoá, I/O, luồng, JIT… và cả sự kiện của Spring/ứng dụng nếu bạn thêm.'),
        table(['Template', 'Chi phí', 'Dùng khi'], [
          ['<code>default</code>', 'Thấp, an toàn để chạy liên tục', 'Ghi liên tục để có dữ liệu khi sự cố xảy ra'],
          ['<code>profile</code>', 'Cao hơn, nhiều dữ liệu hơn', 'Điều tra hiệu năng có chủ đích trong thời gian ngắn'],
        ]),
        code(J`
# 1) Bật khi khởi động: ghi 2 phút rồi dừng, template profile
java -XX:StartFlightRecording:duration=120s,filename=app.jfr,settings=profile -jar app.jar

# 2) Ghi LIÊN TỤC (giữ vài giờ gần nhất trên đĩa), dump khi cần
java -XX:StartFlightRecording:disk=true,maxage=6h,settings=default -jar app.jar

# 3) Bật trên tiến trình đang chạy
jcmd <pid> JFR.start name=incident settings=profile duration=2m filename=/tmp/incident.jfr
jcmd <pid> JFR.check
jcmd <pid> JFR.dump name=incident filename=/tmp/incident.jfr        # lưu lại phần đã ghi
jcmd <pid> JFR.stop name=incident
`, { lang: 'bash' }),
        note('Tài liệu JDK in một số ví dụ <code>-XX:StartFlightRecording</code> với dấu chấm trước tham số; cú pháp đúng thường là <strong>dấu hai chấm</strong> như trên. Hãy đối chiếu trang "java" và "jfr" trong Tool Specifications của đúng phiên bản JDK bạn dùng khi cần các tuỳ chọn khác (<code>maxsize</code>, <code>dumponexit</code>…).'),
        h3('Đọc bản ghi'),
        code(J`
jfr summary app.jfr                                  # tổng quan: số sự kiện theo loại
jfr print --events jdk.GarbageCollection app.jfr      # in một loại sự kiện
jfr view hot-methods app.jfr                          # (JDK 21+) bảng "phương thức nóng nhất"
`, { lang: 'bash' }),
        ul([
          '<strong>JDK Mission Control (JMC)</strong> là công cụ đồ hoạ để mở file <code>.jfr</code> (tải riêng, không nằm trong JDK). Trang <em>Automated Analysis Results</em> nêu sẵn các phát hiện; có các trang Method Profiling, Memory, Threads, Lock Instances, JVM Internals (GC), Environment.',
          '<strong>Method profiling:</strong> tìm "hot methods" và cây gọi để thấy thời gian CPU đi đâu. Kết hợp với trace (bài 61) để biết request nào gây ra.',
          '<strong>Cấp phát:</strong> các lớp/ vị trí cấp phát nhiều nhất giải thích áp lực GC (bài 21).',
          '<strong>Khoá và luồng:</strong> thời gian chờ monitor, luồng bị chặn.',
          '<strong>Virtual threads:</strong> JFR có sự kiện cho vòng đời virtual thread và <code>jdk.VirtualThreadPinned</code> (bị ghim vào carrier, bài 19, 58); với Java 24+, việc <code>synchronized</code> gây pinning đã giảm nhiều. (Cờ cũ <code>-Djdk.tracePinnedThreads</code> được thay thế bởi sự kiện JFR ở các bản mới: kiểm tra ghi chú phát hành JDK của bạn.)',
        ]),
        h3('JDK 25: những gì mới cho JFR'),
        ul([
          '<strong>Cooperative sampling (JEP 518):</strong> cách lấy mẫu stack ổn định, mở rộng tốt hơn so với kiểu cũ.',
          '<strong>Method timing &amp; tracing (JEP 520):</strong> bên cạnh lấy mẫu thống kê, giờ có thể đo <em>chính xác</em> thời gian và số lần gọi của những phương thức bạn chọn (sự kiện <code>jdk.MethodTiming</code>, <code>jdk.MethodTrace</code>) và xem qua <code>jfr view</code>.',
          'Lưu ý: tôi không đọc được văn bản JEP khi soạn bài (trang bị chặn), nên <strong>cú pháp bộ lọc phương thức</strong> hãy lấy từ JEP 520 và tài liệu <code>jfr</code> của JDK 25 thay vì từ bài này.',
        ]),
        tip('Quy trình thực tế: <strong>bật JFR liên tục ở mức <code>default</code></strong> trong production. Khi có sự cố, <code>JFR.dump</code> để lấy dữ liệu của vài giờ <em>trước</em> sự cố, thứ mà bạn không bao giờ có nếu chỉ bắt đầu ghi sau khi nó đã xảy ra.'),

        h('5. Heap dump: tìm rò rỉ bộ nhớ'),
        code(J`
# Lấy heap dump từ tiến trình đang chạy (CÓ THỂ TẠM DỪNG ứng dụng; file lớn bằng cỡ heap đang dùng)
jcmd <pid> GC.heap_dump /tmp/heap.hprof

# Tự động lấy khi hết bộ nhớ: nên LUÔN bật cho dịch vụ production
java -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps -jar app.jar

# Cách cũ: jmap -dump:format=b,file=heap.hprof <pid>   (jcmd được khuyến nghị)
`, { lang: 'bash' }),
        ul([
          '<strong>Công cụ phân tích:</strong> Eclipse MAT (Memory Analyzer), VisualVM, JDK Mission Control có plug-in phân tích heap. Việc cần làm: mở dump → <em>Leak Suspects</em> → <strong>dominator tree</strong> (đối tượng nào giữ nhiều bộ nhớ nhất) → <strong>đường dẫn tới GC root</strong> (ai đang giữ nó sống).',
          '<strong>Cách đọc:</strong> một <code>HashMap</code> khổng lồ trong một field static, hàng triệu <code>Session</code>, một danh sách listener không bao giờ giảm: đường tới GC root cho bạn biết <em>dòng code nào</em> giữ.',
          '<strong>Chẩn đoán nhanh không cần dump:</strong> chạy <code>GC.class_histogram</code> hai lần cách nhau vài phút; lớp nào số lượng tăng đều là nghi phạm.',
          '<strong>Bộ nhớ ngoài heap:</strong> khi heap bình thường mà tiến trình vẫn phình (metaspace, direct memory, luồng, native), bật <strong>Native Memory Tracking</strong>: <code>-XX:NativeMemoryTracking=summary</code> rồi <code>jcmd &lt;pid&gt; VM.native_memory summary</code> (và <code>baseline</code> + <code>summary.diff</code> để so sánh theo thời gian).',
        ]),
        warn('<strong>Heap dump chứa mọi thứ trong bộ nhớ</strong>: mật khẩu, token, dữ liệu cá nhân của khách hàng. Xử lý như dữ liệu mật: lưu ở nơi hạn chế truy cập, <strong>không đính kèm vào ticket/email</strong>, xoá khi xong. Endpoint Actuator <code>/heapdump</code> (bài 37) <strong>không bao giờ</strong> được mở ra ngoài. Lấy heap dump cũng có thể tạm dừng ứng dụng vài giây tới hàng chục giây: tốt nhất lấy từ một instance đã được rút khỏi load balancer.'),

        h('6. Làm việc an toàn trên production và container'),
        table(['Rủi ro', 'Nguyên tắc'], [
          ['Công cụ ảnh hưởng hiệu năng', 'JFR (<code>default</code>) và <code>jcmd Thread.print</code> gần như vô hại; heap dump và <code>profile</code> dài thì không: rút instance khỏi cân bằng tải, hoặc làm trên bản sao có tải thật'],
          ['Lộ dữ liệu nhạy cảm', 'Heap dump/thread dump/JFR có thể chứa dữ liệu thật: kiểm soát lưu trữ và truy cập'],
          ['Container: không có công cụ trong image', 'Image chạy production thường chỉ có JRE tối giản: dùng container chẩn đoán đi kèm (<em>ephemeral container</em>, <code>kubectl debug</code>) chia sẻ không gian tiến trình, hoặc chuẩn bị sẵn công cụ trong image nội bộ; jcmd phải cùng người dùng với JVM'],
          ['Container: mất file khi pod chết', 'Ghi <code>HeapDumpPath</code>/JFR vào <strong>volume bền vững</strong> hoặc đẩy ra kho lưu trữ trước khi pod bị xoá'],
          ['Bộ nhớ container', 'Dùng <code>-XX:MaxRAMPercentage</code> (bài 21): để chỗ cho metaspace, luồng, direct memory; heap dump cần dung lượng đĩa cỡ heap'],
        ]),
        code(J`
# Kubernetes (bài 67): đính kèm container chẩn đoán vào pod đang chạy, chia sẻ tiến trình để jcmd thấy JVM
kubectl debug -it <pod> --image=eclipse-temurin:25-jdk --target=<tên-container> -- bash
`, { lang: 'bash' }),

        h('7. Ví dụ điều tra: "API chậm dần rồi đứng"'),
        ol([
          '<strong>Dashboard (bài 62):</strong> p95 tăng từ 09:10, tỷ lệ lỗi 5xx bắt đầu 09:25; CPU thấp; heap bình thường. → Không phải CPU, không phải bộ nhớ: nghi <em>đang chờ</em>.',
          '<strong>Trace (bài 61):</strong> các request chậm có span "get connection" kéo dài vài giây, trước cả khi tới câu SQL.',
          '<strong>Metric pool:</strong> số connection đang chờ &gt; 0 liên tục; connection đang dùng = tối đa.',
          '<strong>Thread dump ×3:</strong> 180 luồng <code>WAITING</code> ở <code>HikariPool.getConnection</code>; 10 luồng giữ connection đều đang ở <code>RestClient…</code> (gọi isbn-service) <strong>bên trong</strong> <code>@Transactional</code>.',
          '<strong>Kết luận:</strong> isbn-service chậm + gọi HTTP trong transaction giữ connection → cạn pool → mọi request khác xếp hàng. (Bài 41 đã cảnh báo đúng điều này.)',
          '<strong>Sửa:</strong> chuyển lời gọi HTTP ra ngoài transaction; thêm timeout/bulkhead (bài 51–52); chỉnh pool; thêm cảnh báo cho "connection chờ".',
          '<strong>Xác nhận:</strong> tái hiện bằng WireMock chậm + test tải; đo lại p95; thêm test hồi quy.',
        ]),
        tip('Mỗi lần sự cố là một cơ hội: viết <strong>hậu kiểm không đổ lỗi (blameless postmortem)</strong> ghi lại triệu chứng, bằng chứng, nguyên nhân gốc, cách sửa và <em>cảnh báo/test mới</em> để lần sau phát hiện sớm hơn. Một "runbook điều tra" ngắn như mục 7 là tài sản của cả đội.'),
      ],
      summary: [
        'Điều tra có phương pháp: triệu chứng (metric) → phân loại → giả thuyết → bằng chứng (dump/JFR/trace) → xác nhận → sửa → đo lại.',
        '<code>jcmd</code> là công cụ chủ đạo; thread dump lấy nhiều bản (kể cả virtual threads dạng file); đọc trạng thái <code>BLOCKED</code>/<code>WAITING</code> và tìm điểm chờ chung (deadlock, cạn pool).',
        'JFR: chi phí thấp, bật liên tục (<code>default</code>), dump khi có sự cố; JMC để phân tích; JDK 25 thêm cooperative sampling (JEP 518) và method timing/tracing (JEP 520).',
        'Heap dump tìm rò rỉ (dominator tree, đường tới GC root) nhưng nhạy cảm và có thể tạm dừng ứng dụng; <code>GC.class_histogram</code> và NMT cho chẩn đoán nhẹ hơn.',
        'Làm việc an toàn: rút instance, bảo vệ dump, chuẩn bị công cụ cho container, ghi ra volume bền vững.',
      ],
      exercises: [
        { title: 'Tái hiện và đọc thread dump cạn pool', desc: 'Đặt Hikari pool = 3, cho một method <code>@Transactional</code> gọi dịch vụ giả chậm 10 giây và chạy 20 request đồng thời. Lấy 3 thread dump bằng <code>jcmd Thread.print -l</code> và chỉ ra: các luồng <code>WAITING</code> ở <code>HikariPool.getConnection</code>, các luồng đang giữ connection.', hint: 'Đối chiếu với metric pool trong <code>/actuator/metrics</code>.' },
        { title: 'Ghi và đọc JFR', desc: 'Chạy ứng dụng với JFR <code>profile</code> trong 2 phút dưới tải (<code>hey</code>). Dùng <code>jfr summary</code> và <code>jfr view hot-methods</code> (hoặc JMC) để tìm 3 phương thức nóng nhất. Thêm một đoạn code CPU nặng cố ý và xác nhận nó nổi lên.', hint: 'So sánh dữ liệu của <code>default</code> và <code>profile</code>.' },
        { title: 'Săn rò rỉ bộ nhớ', desc: 'Dùng ví dụ rò rỉ (map static) ở bài 21 với <code>-Xmx128m -XX:+HeapDumpOnOutOfMemoryError</code>. Khi OOM, mở heap dump bằng Eclipse MAT, tìm Leak Suspects và đường tới GC root; sửa lỗi bằng cache có giới hạn.', hint: 'Trước khi OOM, thử <code>GC.class_histogram</code> hai lần để thấy lớp nào tăng.' },
        { title: 'Runbook sự cố', desc: 'Chọn một trong ba sự cố (cạn pool, rò rỉ bộ nhớ, deadlock) và viết một runbook 1 trang: triệu chứng trên dashboard, lệnh chẩn đoán, cách đọc kết quả, cách giảm nhẹ nhanh, nguyên nhân gốc điển hình, cảnh báo cần thêm.', hint: 'Dùng mục 7 làm khuôn mẫu.' },
      ],
      quiz: [
        { q: 'Vì sao nên lấy nhiều thread dump cách nhau vài giây thay vì một bản?', options: ['Để tăng độ phủ', 'Luồng "đứng" cùng một chỗ qua nhiều bản mới là thủ phạm; một bản chỉ là ảnh chụp tức thời', 'JVM yêu cầu', 'Để tránh heap dump'], answer: 1, explain: 'So sánh các bản để phân biệt luồng đang làm việc bình thường với luồng bị kẹt.' },
        { q: 'Độ trễ cao nhưng CPU thấp, nhiều luồng <code>WAITING</code> ở <code>HikariPool.getConnection</code>. Chẩn đoán?', options: ['Vòng lặp nóng', 'Cạn connection pool: connection bị giữ lâu (ví dụ gọi API ngoài trong transaction) trong khi các request khác xếp hàng', 'Rò rỉ bộ nhớ', 'GC pause'], answer: 1, explain: 'Sửa bằng cách rút việc chậm khỏi transaction, thêm timeout/bulkhead, chỉnh pool.' },
        { q: 'Vì sao bật JFR liên tục ở mức <code>default</code> trên production là thói quen tốt?', options: ['JFR nhanh hơn mọi công cụ', 'Chi phí thấp và khi sự cố xảy ra bạn có sẵn dữ liệu của khoảng thời gian trước đó', 'Để giảm heap', 'Để bật virtual threads'], answer: 1, explain: 'Bạn không thể ghi quá khứ sau khi sự cố đã xảy ra.' },
        { q: 'Rủi ro lớn nhất của heap dump?', options: ['File nhỏ', 'Chứa mật khẩu, token, dữ liệu khách hàng và có thể tạm dừng ứng dụng', 'Không đọc được', 'Làm tăng CPU vĩnh viễn'], answer: 1, explain: 'Xử lý như dữ liệu mật; lấy từ instance đã rút khỏi cân bằng tải.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 8 ─────────────────────── */
    p8: {
      time: '16–22 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Có bộ test nhiều tầng (unit, slice, tích hợp Testcontainers, contract) đủ tin cậy để nâng cấp và tái cấu trúc',
        'Quan sát đầy đủ Library API: metric, trace, log liên kết bằng traceId, dashboard và cảnh báo',
        'Thực hành chẩn đoán sự cố có phương pháp với thread dump, JFR và heap dump trên các lỗi được tiêm có chủ đích',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Biến <strong>Library API</strong> (kèm isbn-service và notification-service ở Giai đoạn 7) từ "chạy được" thành "tin tưởng được và vận hành được": bạn có thể <em>chứng minh</em> nó đúng và <em>nhìn thấy</em> nó đang làm gì khi chạy.'),

        h('2. Yêu cầu'),
        h3('A. Chiến lược và bộ test'),
        ul([
          '<strong>Unit test</strong> cho service/domain (JUnit 5 + AssertJ + Mockito/fake, <code>Clock.fixed</code>): mục tiêu độ phủ dòng ≥ 80% cho lớp nghiệp vụ (JaCoCo) — nhưng hãy dùng làm chỉ dẫn, không phải đích.',
          '<strong>Test slice</strong>: <code>@WebMvcTest</code> (mọi controller: 200/201/400/401/403/404/409, Problem Details, versioning), <code>@DataJpaTest</code> + Testcontainers (bài 46), <code>@JsonTest</code> cho các DTO có annotation, <code>@RestClientTest</code> hoặc WireMock cho <code>IsbnLookup</code>.',
          '<strong>Test tích hợp</strong> <code>@SpringBootTest</code> + <code>RestTestClient</code> + Testcontainers (PostgreSQL, Redis, Kafka): luồng tạo tài liệu → mượn → trả; mượn đồng thời; consumer idempotent; DLT.',
          '<strong>Bộ test bảo mật tham số hoá</strong> (vai trò × đường dẫn × method) cùng test BOLA và test đường dẫn mới bị <code>denyAll</code>; dùng <code>JwtDecoder</code> giả.',
          '<strong>Chốt chặn N+1</strong> bằng Hibernate Statistics cho các danh sách chính.',
          '<code>*Test</code> chạy ở <code>test</code>, <code>*IT</code> ở <code>verify</code> (Failsafe); <strong>số ngữ cảnh Spring khởi động</strong> được đo và giữ ở mức tối thiểu (dùng chung <code>TestcontainersConfig</code>, gom <code>@MockitoBean</code>); không có <code>@DirtiesContext</code> thừa; không <code>Thread.sleep</code> (dùng Awaitility).',
        ]),
        h3('B. Contract testing'),
        ul([
          'Hợp đồng <strong>Pact</strong> (hoặc Spring Cloud Contract nếu tương thích Boot 4 của bạn) giữa Library API (consumer) và isbn-service (provider) cho: sách tồn tại (200), không tồn tại (404).',
          'Provider verification chạy trong build của isbn-service; chứng minh bằng cách đổi tên một trường ở provider làm test đỏ.',
          'Một hợp đồng (pact message hoặc test schema JSON dùng chung) cho <code>LoanEvent</code> giữa Library API và notification-service; chứng minh thêm trường mới không vỡ, đổi tên trường vỡ.',
        ]),
        h3('C. Observability'),
        ul([
          'Actuator + Micrometer + registry Prometheus; <code>percentiles-histogram</code> cho <code>http.server.requests</code>; endpoint chỉ mở trên cổng quản trị (hoặc bảo vệ bằng Security).',
          '<strong>Metric nghiệp vụ</strong>: <code>library.loans.created</code> (Counter), <code>library.loans.borrow.duration</code> (Timer), <code>library.loans.overdue</code> (Gauge cập nhật theo lịch), <code>library.isbn.fallbacks</code> (Counter đếm số lần suy giảm); không có nhãn cardinality cao.',
          '<strong>Tracing</strong> OpenTelemetry (OTLP) cho Library API, isbn-service và notification-service: một request tạo tài liệu cho thấy một trace liền mạch qua HTTP; một sự kiện mượn cho thấy trace nối từ API qua Kafka tới notification-service. Lấy mẫu 100% ở dev, 10% ở profile prod.',
          '<strong>Log</strong> JSON ra stdout có <code>traceId</code>/<code>spanId</code>; đưa vào Loki; tìm được log theo <code>traceId</code> từ một trace.',
          '<code>compose.observability.yaml</code> dựng Prometheus, Grafana, Loki (và Collector/Tempo hoặc <code>grafana/otel-lgtm</code> cho trace) với datasource và dashboard được <strong>provisioning bằng file</strong>.',
          '<strong>Dashboard</strong> "Library API": hàng RED (request/giây theo uri, tỷ lệ 5xx, p95/p99), hàng phụ thuộc (thời gian gọi isbn-service, retry/fallback, Kafka lag), hàng tài nguyên (heap, GC, luồng, pool connection), hàng nghiệp vụ (khoản mượn/phút, quá hạn).',
          '<strong>Cảnh báo</strong> (Prometheus rules): tỷ lệ 5xx, p95 cao, instance down, pool connection chờ lâu, DLT có tin; mỗi cảnh báo có <code>for</code>, mức (page/ticket) và liên kết runbook.',
        ]),
        h3('D. Chẩn đoán sự cố có chủ đích'),
        p('Thêm cờ cấu hình (profile <code>chaos</code>, <strong>không bao giờ bật ở production</strong>) cho ba lỗi, và với mỗi lỗi viết <strong>báo cáo điều tra</strong> theo khuôn của bài 63 (triệu chứng trên dashboard → bằng chứng → nguyên nhân → sửa → test hồi quy):'),
        table(['Lỗi tiêm vào', 'Bằng chứng cần thu thập', 'Cách sửa mong đợi'], [
          ['<strong>Cạn connection pool</strong>: gọi isbn-service chậm bên trong <code>@Transactional</code> với pool nhỏ', 'Dashboard (p95↑, CPU thấp), trace (span lấy connection dài), thread dump ×3 (luồng chờ <code>HikariPool.getConnection</code>)', 'Đưa lời gọi HTTP ra ngoài transaction; timeout/bulkhead; test hồi quy'],
          ['<strong>Rò rỉ bộ nhớ</strong>: cache static không giới hạn theo <code>memberId</code>', 'Biểu đồ heap tăng, <code>GC.class_histogram</code> ×2, heap dump mở bằng MAT (dominator tree, đường tới GC root)', 'Cache có giới hạn/TTL; cảnh báo heap; test'],
          ['<strong>Điểm nóng CPU</strong>: thuật toán O(n²) trong báo cáo quá hạn', 'JFR <code>profile</code> (hot methods) và trace của endpoint báo cáo', 'Đổi thuật toán/truy vấn SQL; đo lại; benchmark/test hiệu năng'],
        ]),
        ul([
          'Tạo tải bằng <code>hey</code>/<code>k6</code> để tái hiện từng lỗi; ghi lại kết quả đo trước và sau khi sửa.',
          'Tất cả file dump/JFR của bài tập <strong>không được commit vào Git</strong> (có thể chứa dữ liệu thật); chỉ commit báo cáo và ảnh chụp đã loại bỏ thông tin nhạy cảm.',
        ]),
        h3('E. Tài liệu vận hành'),
        ul([
          '<code>OPERATIONS.md</code>: cách khởi động ngăn xếp quan sát, các dashboard, danh sách cảnh báo và runbook, cách lấy thread dump/JFR/heap dump an toàn cho môi trường container.',
          '<code>TESTING.md</code>: bản đồ test (mối quan hệ × loại test × nơi chạy × thời gian), cách chạy từng nhóm, quy ước đặt tên và dữ liệu test.',
        ]),

        h('3. Cấu trúc đề xuất'),
        code(J`
library/
├── compose.yaml                             postgres, redis, kafka, keycloak, isbn-service…
├── compose.observability.yaml               prometheus, loki, grafana (+ otel-lgtm hoặc collector/tempo)
├── observability/
│   ├── prometheus.yml, alerts.yml
│   └── grafana/provisioning/{datasources,dashboards}/…
├── OPERATIONS.md, TESTING.md
├── src/main/java/com/example/library/
│   ├── observability/  LoanMetrics, ObservabilityConfig …
│   └── chaos/          ChaosConfig (profile chaos: 3 lỗi tiêm vào)
└── src/test/java/…
    ├── unit/   slice/   integration/   contract/   security/
    └── TestcontainersConfig.java, FakeJwtConfig.java, fixtures/
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Rà soát và hoàn thiện unit/slice test; bộ test bảo mật tham số hoá; chốt chặn N+1; đo số ngữ cảnh', '4 giờ'],
          ['2', 'Test tích hợp <code>RestTestClient</code> + Testcontainers; test Kafka idempotent/DLT; JaCoCo', '4 giờ'],
          ['3', 'Contract test Pact cho isbn-service và <code>LoanEvent</code>; provider verification', '3 giờ'],
          ['4', 'Metric nghiệp vụ, tracing OTLP, log có traceId; compose quan sát; provisioning', '4 giờ'],
          ['5', 'Dashboard RED + phụ thuộc + tài nguyên; luật cảnh báo + runbook', '3 giờ'],
          ['6', 'Ba kịch bản chẩn đoán (pool, rò rỉ, CPU) với báo cáo; <code>OPERATIONS.md</code>, <code>TESTING.md</code>', '4 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Đổi tên một trường trong phản hồi của isbn-service: test provider đỏ <em>trước khi</em> chạy bất kỳ môi trường tích hợp nào.',
          'Xoá một luật phân quyền hoặc quên <code>@EnableMethodSecurity</code>: ít nhất một test đỏ.',
          'Số ngữ cảnh Spring khởi động trong cả bộ test được ghi lại và có lý do cho từng ngữ cảnh; cả bộ test (không kể contract/e2e) chạy trong thời gian hợp lý và ổn định qua 5 lần chạy liên tiếp (không flaky).',
          'Từ một cảnh báo <code>HighErrorRate</code> bạn lần ra: panel dashboard → trace của một request lỗi → dòng log cùng <code>traceId</code> trong vài thao tác.',
          'Một trace tạo khoản mượn thể hiện đủ: HTTP vào → DB → HTTP ra isbn-service → publish Kafka → consumer ở notification-service (cùng <code>traceId</code>).',
          'Không có nhãn metric nào chứa id riêng từng bản ghi; <code>/actuator/prometheus</code> không công khai ra ngoài.',
          'Ba báo cáo điều tra có đủ bằng chứng (ảnh dashboard, đoạn thread dump, ảnh JFR/MAT) và test hồi quy; không có dump nào bị commit.',
        ]),
        h3('Mở rộng'),
        ul([
          'Mutation testing (PIT) cho <code>LoanService</code> và cải thiện test cho tới khi mutation score chấp nhận được.',
          'SLO "99,5% request thành công trong 30 ngày" và cảnh báo đốt ngân sách lỗi (burn rate) nhiều cửa sổ.',
          'Derived field trong Grafana để bấm từ dòng log sang trace và ngược lại; exemplar nối metric với trace.',
          'Test hiệu năng tự động (k6) chạy trong CI với ngưỡng p95; so sánh trước/sau khi bật virtual threads (bài 58).',
          'Spring Cloud Contract cho phía isbn-service nếu tương thích Boot 4 của bạn, và so sánh với Pact.',
        ]),
      ],
      summary: [
        'Bạn đã có niềm tin (test nhiều tầng, contract) và tầm nhìn (metric, trace, log liên kết, dashboard, cảnh báo) về Library API.',
        'Bạn đã luyện quy trình chẩn đoán có phương pháp với dữ liệu thật thay vì đoán mò.',
        'Giai đoạn 9 sẽ đóng gói, tự động hoá triển khai (Docker, CI/CD, Kubernetes, native image) cho chính hệ thống này.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
