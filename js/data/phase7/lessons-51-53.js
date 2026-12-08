(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 51 ───────────────────────── */
    51: {
      time: '140 phút', level: 'Nâng cao',
      goals: [
        'Gọi dịch vụ HTTP khác bằng RestClient; xử lý lỗi, timeout, header, interceptor đúng cách',
        'Định nghĩa client khai báo bằng HTTP Service Clients (@HttpExchange) và đăng ký với @ImportHttpServices',
        'Thiết kế lớp client bọc dịch vụ ngoài (anti-corruption layer) thay vì để DTO bên ngoài tràn vào code',
        'Hiểu rủi ro SSRF khi gọi URL do người dùng cung cấp và cách phòng',
        'Kiểm thử client mà không cần dịch vụ thật',
      ],
      blocks: [
        h('1. Vì sao cần HTTP client, và chọn cái nào?'),
        p('Gần như mọi hệ thống thật đều gọi dịch vụ khác: tra cứu thông tin ISBN, thanh toán, gửi SMS, dịch vụ nội bộ của đội khác. Spring Framework 7 có bốn lựa chọn:'),
        table(['Công cụ', 'Phong cách', 'Dùng khi'], [
          ['<strong>RestClient</strong>', 'Đồng bộ (chặn luồng), API fluent', '<strong>Lựa chọn mặc định</strong> cho ứng dụng Spring MVC; kết hợp tốt với virtual thread (bài 58)'],
          ['<strong>HTTP Service Clients</strong>', 'Khai báo bằng interface, chạy trên RestClient (hoặc WebClient)', 'Muốn code ngắn gọn như viết controller; nhiều endpoint'],
          ['<code>WebClient</code>', 'Reactive (không chặn)', 'Ứng dụng WebFlux (bài 53)'],
          ['<code>RestTemplate</code>', 'Đồng bộ, API cũ', 'Chỉ khi bảo trì code cũ: tài liệu Spring 7 ghi là đã deprecated, nên dùng <code>RestClient</code>'],
        ]),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-restclient</artifactId>             <!-- Boot 4: RestClient (và RestTemplate) -->
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-restclient-test</artifactId>        <!-- test starter đi kèm -->
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        note('Starter <code>spring-boot-starter-webmvc</code> thường đã kéo sẵn <code>RestClient</code> vào classpath. Ở Boot 4, phần cấu hình tự động của HTTP client nằm ở các module riêng (<code>spring-boot-restclient</code>, <code>spring-boot-http-client</code>…); nếu <code>RestClient.Builder</code> không được tiêm, hãy thêm starter ở trên.'),

        h('2. RestClient'),
        h3('Tạo client'),
        code(J`
@Service
class IsbnClient {

    private final RestClient restClient;

    IsbnClient(RestClient.Builder builder) {                        // Boot tự cấu hình sẵn Builder (JSON, request factory…)
        this.restClient = builder
                .baseUrl("https://isbn.example.com/api")
                .defaultHeader("Accept", "application/json")
                .build();                                             // RestClient an toàn đa luồng: tạo một lần, dùng lại
    }
}
`),
        ul([
          '<code>RestClient.Builder</code> do Boot cung cấp là bean kiểu <em>prototype</em> đã gắn bộ chuyển đổi JSON (Jackson 3, bài 36) và request factory phù hợp. Có thể <code>builder.clone()</code> hoặc khai báo <code>RestClientCustomizer</code> để tuỳ biến cho toàn ứng dụng.',
          'Không có Boot: <code>RestClient.create()</code> hoặc <code>RestClient.builder()…build()</code>; khi đó bạn tự lo mọi cấu hình.',
          'Boot tự chọn thư viện HTTP theo thứ tự: Apache HttpClient, Jetty HttpClient, Reactor Netty, <code>java.net.http.HttpClient</code> của JDK, rồi <code>HttpURLConnection</code>.',
        ]),
        h3('Gọi và đọc kết quả'),
        code(J`
// GET, ánh xạ JSON → record
IsbnInfo info = restClient.get()
        .uri("/books/{isbn}", isbn)
        .retrieve()
        .body(IsbnInfo.class);

// Danh sách (kiểu generic cần ParameterizedTypeReference)
List<IsbnInfo> list = restClient.get().uri("/books?author={a}", author)
        .retrieve()
        .body(new ParameterizedTypeReference<List<IsbnInfo>>() { });

// Cần status/header
ResponseEntity<IsbnInfo> entity = restClient.get().uri("/books/{isbn}", isbn)
        .retrieve().toEntity(IsbnInfo.class);

// POST có body
ResponseEntity<Void> created = restClient.post().uri("/reviews")
        .contentType(MediaType.APPLICATION_JSON)
        .body(new ReviewRequest(isbn, 5, "Rất hay"))
        .retrieve()
        .toBodilessEntity();
`),
        h3('Xử lý lỗi'),
        p('Mặc định, <code>retrieve()</code> ném exception (lớp con của <code>RestClientException</code>) khi gặp 4xx/5xx. Dùng <code>onStatus</code> để chuyển thành exception của riêng bạn hoặc xử lý "không tìm thấy" như một giá trị:'),
        code(J`
Optional<IsbnInfo> find(String isbn) {
    try {
        return Optional.ofNullable(restClient.get().uri("/books/{isbn}", isbn)
                .retrieve()
                .onStatus(status -> status.value() == 404, (request, response) -> { })   // 404 không phải lỗi: để body = null
                .body(IsbnInfo.class));
    } catch (RestClientResponseException ex) {                                              // 4xx/5xx còn lại
        throw new ExternalServiceException("ISBN service trả " + ex.getStatusCode(), ex);
    } catch (ResourceAccessException ex) {                                                  // timeout, không kết nối được
        throw new ExternalServiceException("Không gọi được ISBN service", ex);
    }
}
`),
        warn('<code>exchange(...)</code> cho bạn toàn quyền với phản hồi nhưng <strong>bỏ qua status handler</strong> và bạn phải tự đóng/đọc phản hồi cẩn thận. Chỉ dùng khi <code>retrieve()</code> không đủ.'),

        h('3. Timeout — thứ bắt buộc phải đặt'),
        warn('Nhiều request factory không có timeout mặc định nghĩa là <strong>chờ vô hạn</strong>. Một dịch vụ ngoài treo sẽ làm treo luồng của bạn, rồi cạn pool, rồi cả ứng dụng đứng (đặc biệt nguy hiểm khi gọi dây chuyền). <strong>Luôn đặt connect timeout và read timeout.</strong>'),
        code(J`
spring:
  http:
    clients:                                  # áp dụng cho MỌI HTTP client do Boot cấu hình
      connect-timeout: 2s
      read-timeout: 5s
      redirects: dont-follow                  # mặc định an toàn: không tự theo chuyển hướng
`, { lang: 'yaml' }),
        code(J`
@Bean
RestClientCustomizer restClientTimeouts(ClientHttpRequestFactoryBuilder<?> factories) { … }       // hoặc dùng HttpClientSettings (dưới)

// Tự dựng với HttpClientSettings (Boot 4)
HttpClientSettings settings = HttpClientSettings.defaults()
        .withConnectTimeout(Duration.ofSeconds(2))
        .withReadTimeout(Duration.ofSeconds(5));
ClientHttpRequestFactory factory = ClientHttpRequestFactoryBuilder.detect().build(settings);
RestClient client = builder.baseUrl("https://isbn.example.com").requestFactory(factory).build();
`),
        note('Tên lớp và package của cấu hình HTTP client nằm trong module <code>spring-boot-http-client</code> và thay đổi giữa các phiên bản Boot: hãy để IDE gợi ý import và đối chiếu mục "HTTP Clients" trong tài liệu Boot 4.2. Cách an toàn nhất là dùng <em>thuộc tính</em> như trên. Mọi group HTTP Service Client cũng có thể ghi đè timeout riêng (mục 5).'),
        table(['Timeout', 'Nghĩa', 'Gợi ý'], [
          ['Connect', 'Thời gian tối đa để thiết lập kết nối', '1–3 giây'],
          ['Read', 'Thời gian tối đa chờ dữ liệu phản hồi', 'Theo SLA của dịch vụ, thường 2–10 giây'],
          ['Tổng (deadline)', 'Thời hạn của cả thao tác (kể cả retry)', 'Nhỏ hơn timeout của người gọi bạn (bài 52)'],
        ]),

        h('4. Lớp client bọc dịch vụ ngoài'),
        p('Đừng rải <code>restClient.get()…</code> khắp ứng dụng. Gom vào <strong>một class client</strong> với giao diện theo ngôn ngữ của <em>bạn</em>; DTO và lỗi của bên ngoài dừng lại ở đó (anti-corruption layer):'),
        code(J`
// DTO của dịch vụ ngoài: nằm trong package của client, không lộ ra ngoài
record IsbnInfoDto(String isbn13, String bookTitle, List<String> writers, Integer pages) { }

// Mô hình của BẠN
public record BookMetadata(String isbn, String title, List<String> authors, int pageCount) { }

@Component
public class IsbnLookup {
    private final RestClient restClient;
    IsbnLookup(RestClient.Builder builder, @Value("§{library.isbn.base-url}") String baseUrl) {
        this.restClient = builder.baseUrl(baseUrl)
                .requestInterceptor(new RequestIdPropagation())             // chuyển tiếp X-Request-Id (dưới)
                .build();
    }

    public Optional<BookMetadata> find(String isbn) {
        IsbnInfoDto dto = …;                                                // gọi như ở mục 2
        return Optional.ofNullable(dto).map(d ->
                new BookMetadata(d.isbn13(), d.bookTitle(), List.copyOf(d.writers()), d.pages() == null ? 0 : d.pages()));
    }
}

class RequestIdPropagation implements ClientHttpRequestInterceptor {
    @Override
    public ClientHttpResponse intercept(HttpRequest request, byte[] body, ClientHttpRequestExecution execution) throws IOException {
        String id = MDC.get("requestId");                                    // từ filter ở bài 37
        if (id != null) request.getHeaders().set("X-Request-Id", id);        // theo dõi một request xuyên qua nhiều dịch vụ
        return execution.execute(request, body);
    }
}
`, { title: 'Anti-corruption layer' }),
        ul([
          'Khi dịch vụ ngoài đổi định dạng, bạn chỉ sửa <strong>một chỗ</strong>.',
          'Đặt tên lỗi theo nghiệp vụ của bạn (<code>ExternalServiceException</code>) và ánh xạ sang HTTP ở <code>@RestControllerAdvice</code> (<code>502 Bad Gateway</code>/<code>503</code>/<code>504</code>, bài 27, 34).',
          'Bí mật (API key) lấy từ cấu hình/kho bí mật (bài 32) và gắn bằng <code>defaultHeader</code> hoặc interceptor; <strong>không log</strong> header <code>Authorization</code>.',
          'Dữ liệu từ dịch vụ ngoài là <strong>không đáng tin</strong>: kiểm tra null, giới hạn kích thước, đừng chèn nguyên văn vào SQL/HTML.',
        ]),

        h('5. HTTP Service Clients: client khai báo bằng interface'),
        p('Thay vì viết lặp lại <code>restClient.get().uri(…).retrieve().body(…)</code>, bạn <em>khai báo</em> endpoint như controller đảo ngược; Spring sinh cài đặt:'),
        code(J`
@HttpExchange("/books")
public interface IsbnApi {

    @GetExchange("/{isbn}")
    IsbnInfoDto byIsbn(@PathVariable String isbn);

    @GetExchange
    List<IsbnInfoDto> byAuthor(@RequestParam("author") String author);

    @PostExchange("/{isbn}/reviews")
    void addReview(@PathVariable String isbn, @RequestBody ReviewRequest review);

    @GetExchange(url = "/{isbn}", version = "1.1")             // API versioning phía client (bài 35)
    IsbnInfoDto byIsbnV11(@PathVariable String isbn);
}
`),
        p('Cách đăng ký trong Boot 4 là dùng <code>@ImportHttpServices</code> theo <em>nhóm</em> (group), rồi cấu hình URL và timeout bằng thuộc tính:'),
        code(J`
@SpringBootApplication
@ImportHttpServices(group = "isbn", basePackages = "com.example.library.isbn")        // quét các interface @HttpExchange trong package
class LibraryApplication { … }
`),
        code(J`
spring:
  http:
    serviceclient:
      isbn:                                    # tên nhóm
        base-url: https://isbn.example.com/api
        connect-timeout: 2s                    # ghi đè giá trị chung spring.http.clients.*
        read-timeout: 4s
`, { lang: 'yaml' }),
        code(J`
// Tuỳ biến theo nhóm (ví dụ thêm header cho mọi lời gọi)
@Bean
RestClientHttpServiceGroupConfigurer groupConfigurer() {
    return groups -> groups.forEachClient((group, clientBuilder) ->
            clientBuilder.defaultHeader("X-Client", "library-api/" + group.name()));
}

// Cách thủ công (không dùng @ImportHttpServices), hoạt động ở mọi phiên bản Spring 6.1+
IsbnApi api = HttpServiceProxyFactory
        .builderFor(RestClientAdapter.create(restClient))
        .build()
        .createClient(IsbnApi.class);
`),
        note('Tính năng này còn tương đối mới: các thuộc tính (<code>spring.http.serviceclient.&lt;nhóm&gt;.*</code>), tên lớp cấu hình nhóm và các tuỳ chọn khác của <code>@ImportHttpServices</code> (như chỉ định danh sách interface cụ thể) cần được đối chiếu với tài liệu Spring Framework 7 / Boot 4.2 mục "HTTP Service Clients". Spring Security 7 thêm hỗ trợ <strong>OAuth2 cho HTTP Service Clients</strong> (gắn access token tự động, kể cả <code>@ClientRegistrationId</code> ở mức type), rất hữu ích để gọi dịch vụ khác bằng Client Credentials (bài 48).'),
        table(['', 'RestClient trực tiếp', 'HTTP Service Client'], [
          ['Độ dài code', 'Nhiều boilerplate', 'Rất ngắn: chỉ khai báo interface'],
          ['Kiểm soát chi tiết (xử lý lỗi từng endpoint, header động)', 'Toàn quyền', 'Hạn chế hơn; xử lý lỗi qua cấu hình chung hoặc bọc ngoài'],
          ['Hợp với', 'Ít endpoint, logic đặc thù', 'Nhiều endpoint theo kiểu REST thông thường'],
        ]),
        tip('Có thể kết hợp cả hai: dùng HTTP Service Client cho phần gọi, rồi bọc nó trong một class <code>IsbnLookup</code> như mục 4 để ánh xạ DTO, bắt lỗi và áp dụng retry (bài 52).'),

        h('6. Cẩn thận SSRF'),
        p('<strong>SSRF (Server-Side Request Forgery)</strong>: kẻ tấn công khiến <em>server của bạn</em> gọi tới địa chỉ nội bộ (<code>http://localhost:8081/admin</code>, endpoint metadata của đám mây <code>http://169.254.169.254/…</code>, mạng nội bộ) bằng cách đưa một URL do họ kiểm soát. Rủi ro xuất hiện khi bạn có chức năng "tải ảnh từ URL", "webhook", "xem trước liên kết".'),
        ul([
          '<strong>Danh sách cho phép (allow-list)</strong> tên miền/IP đích thay vì chặn danh sách đen.',
          'Chỉ cho phép <code>https</code>; <strong>không tự theo chuyển hướng</strong> (<code>redirects: dont-follow</code>) vì chuyển hướng có thể dẫn vào mạng nội bộ.',
          'Phân giải DNS rồi kiểm tra IP đích không thuộc dải riêng/loopback/link-local; cẩn thận DNS rebinding.',
          'Spring Boot 4.1 thêm <strong>bộ lọc địa chỉ</strong> cho HTTP client (<code>InetAddressFilter</code>, ví dụ <code>InetAddressFilter.externalAddresses()</code> truyền vào <code>HttpClientSettings</code>) để chặn địa chỉ nội bộ ở tầng client: xem tài liệu để cấu hình.',
          'Đừng trả nguyên phản hồi của URL đích cho người dùng.',
        ]),

        h('7. Kiểm thử client'),
        code(J`
@Test
void returnsEmptyWhenIsbnNotFound() {
    var builder = RestClient.builder().baseUrl("https://isbn.test");
    MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
    server.expect(requestTo("https://isbn.test/books/0000"))
          .andRespond(withStatus(HttpStatus.NOT_FOUND));

    var lookup = new IsbnLookup(builder);

    assertThat(lookup.find("0000")).isEmpty();
    server.verify();
}

@Test
void mapsServerErrorToExternalServiceException() {
    …
    server.expect(requestTo("https://isbn.test/books/9780132350884"))
          .andRespond(withServerError());
    assertThatThrownBy(() -> lookup.find("9780132350884")).isInstanceOf(ExternalServiceException.class);
}
`),
        ul([
          '<code>MockRestServiceServer</code> thay thế tầng HTTP trong bộ nhớ: nhanh, không cần cổng/mạng.',
          'Để kiểm thử <strong>hành vi thật</strong> (timeout, chậm, ngắt kết nối, nhiều lần retry) dùng <strong>WireMock</strong> hoặc <strong>MockWebServer</strong> chạy server HTTP thật trên cổng ngẫu nhiên, hoặc Testcontainers (bài 46).',
          'Kiểm thử cả <em>đường lỗi</em>: 404, 500, timeout, JSON sai định dạng: đó là lúc client của bạn được thử thách.',
        ]),
      ],
      summary: [
        'RestClient là lựa chọn mặc định (RestTemplate đã deprecated); HTTP Service Clients khai báo endpoint bằng interface.',
        '<strong>Luôn đặt timeout</strong> (connect + read); Boot cấu hình chung bằng <code>spring.http.clients.*</code> và theo nhóm bằng <code>spring.http.serviceclient.&lt;nhóm&gt;.*</code>.',
        'Bọc dịch vụ ngoài trong một class client (anti-corruption layer): ánh xạ DTO, đặt tên lỗi theo nghiệp vụ, chuyển tiếp <code>X-Request-Id</code>.',
        'SSRF: allow-list đích, không theo chuyển hướng, kiểm tra IP; Boot 4.1 có <code>InetAddressFilter</code>.',
        'Kiểm thử bằng <code>MockRestServiceServer</code> và WireMock, kể cả đường lỗi.',
      ],
      exercises: [
        { title: 'IsbnLookup', desc: 'Dựng một dịch vụ giả (một ứng dụng Spring Boot nhỏ hoặc WireMock) trả thông tin ISBN. Viết <code>IsbnLookup</code> bằng <code>RestClient</code> với timeout, xử lý 404 thành <code>Optional.empty()</code> và các lỗi khác thành <code>ExternalServiceException</code>.', hint: 'Cho dịch vụ giả có endpoint chậm (<code>Thread.sleep</code>) để thử read timeout.' },
        { title: 'Thử timeout', desc: 'Chạy mà <em>không</em> đặt timeout, cho dịch vụ giả treo 60 giây và quan sát luồng của bạn bị treo. Sau đó đặt <code>read-timeout: 2s</code> và xác nhận lỗi <code>ResourceAccessException</code> sau 2 giây.', hint: 'Dùng <code>jcmd &lt;pid&gt; Thread.print</code> để thấy luồng đang chờ I/O.' },
        { title: 'Chuyển sang HTTP Service Client', desc: 'Khai báo interface <code>IsbnApi</code> với <code>@GetExchange</code> và đăng ký bằng <code>@ImportHttpServices(group = "isbn", …)</code> + thuộc tính <code>spring.http.serviceclient.isbn.base-url</code>. Giữ lớp bọc <code>IsbnLookup</code>.', hint: 'Nếu thuộc tính khác tài liệu hiện hành, đối chiếu mục "HTTP Service Clients" của Boot 4.2.' },
        { title: 'Chuyển tiếp requestId', desc: 'Thêm interceptor chuyển tiếp <code>X-Request-Id</code> sang dịch vụ ngoài. Xác nhận rằng log của hai dịch vụ cùng mang một mã cho cùng một request đầu vào.', hint: 'Đọc <code>MDC</code> trong interceptor (bài 37); nhớ MDC gắn với luồng.' },
      ],
      quiz: [
        { q: 'Vì sao luôn phải đặt timeout cho HTTP client?', options: ['Để chạy nhanh hơn', 'Dịch vụ ngoài treo sẽ làm treo luồng của bạn và có thể cạn pool, kéo sập cả ứng dụng', 'Spring bắt buộc', 'Để bật HTTPS'], answer: 1, explain: 'Nhiều factory mặc định không timeout; một phụ thuộc chậm không nên làm hỏng toàn hệ thống.' },
        { q: 'Lợi ích chính của lớp bọc (anti-corruption layer) quanh dịch vụ ngoài?', options: ['Chạy nhanh hơn', 'DTO và lỗi của bên ngoài không lan vào code của bạn; thay đổi chỉ sửa một chỗ', 'Bỏ được timeout', 'Tự động retry'], answer: 1, explain: 'Bạn dịch sang mô hình của mình tại biên.' },
        { q: 'Phòng chống SSRF hiệu quả nhất khi cho người dùng nhập URL?', options: ['Chặn vài từ khoá như "localhost"', 'Allow-list đích, không theo chuyển hướng, kiểm tra IP sau khi phân giải DNS', 'Chỉ cần dùng HTTPS', 'Không cần làm gì'], answer: 1, explain: 'Danh sách đen dễ bị vượt qua; hạn chế đích đến là nền tảng.' },
        { q: 'HTTP Service Client khác gì RestClient trực tiếp?', options: ['Dùng giao thức khác', 'Khai báo endpoint bằng interface, Spring sinh cài đặt (chạy trên RestClient)', 'Chỉ dùng cho WebFlux', 'Không hỗ trợ timeout'], answer: 1, explain: 'Rút gọn code lặp; vẫn dựa trên RestClient (hoặc WebClient) bên dưới.' },
      ],
    },

    /* ───────────────────────── BÀI 52 ───────────────────────── */
    52: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vì sao lỗi tạm thời phải được thiết kế để chịu đựng, và những gì KHÔNG được retry',
        'Dùng @Retryable, @ConcurrencyLimit, @EnableResilientMethods và RetryTemplate của Spring Framework 7',
        'Áp dụng backoff + jitter; nhận biết retry storm và khuếch đại retry giữa các tầng',
        'Kết hợp timeout, retry, bulkhead, circuit breaker và fallback thành chiến lược nhất quán',
        'Kiểm thử hành vi retry',
      ],
      blocks: [
        h('1. Mọi lời gọi qua mạng đều có thể hỏng'),
        p('Mạng mất gói, dịch vụ khởi động lại, database chuyển đổi nút chủ, máy chủ quá tải trả 503. Đa số các lỗi này là <strong>tạm thời (transient)</strong>: thử lại sau vài trăm mili-giây thường thành công. <strong>Khả năng chịu lỗi (resilience)</strong> là thiết kế để hệ thống tiếp tục hoạt động, hoặc thoái lui có kiểm soát, thay vì sập dây chuyền.'),
        table(['Kỹ thuật', 'Giải quyết', 'Ghi chú'], [
          ['<strong>Timeout</strong>', 'Không chờ vô hạn', 'Nền tảng; không có timeout thì các kỹ thuật khác vô nghĩa (bài 51)'],
          ['<strong>Retry</strong> (+ backoff, jitter)', 'Lỗi tạm thời', 'Chỉ cho thao tác <em>idempotent</em>; có giới hạn'],
          ['<strong>Bulkhead / giới hạn đồng thời</strong>', 'Một phụ thuộc chậm nuốt hết luồng', '<code>@ConcurrencyLimit</code>, <code>Semaphore</code>'],
          ['<strong>Circuit breaker</strong>', 'Dịch vụ hỏng kéo dài: ngừng gọi để nó hồi phục', 'Không có trong core Spring: Resilience4j'],
          ['<strong>Fallback</strong>', 'Trả giá trị thay thế khi hỏng', 'Dữ liệu cache cũ, giá trị mặc định, tính năng suy giảm'],
          ['<strong>Rate limit</strong>', 'Bảo vệ chính bạn/phụ thuộc', 'Bài 44, 49'],
        ]),

        h('2. Retry: khi nào được, khi nào không'),
        table(['Retry được', 'KHÔNG retry'], [
          ['Timeout, mất kết nối, <code>502/503/504</code>, <code>429</code> (tôn trọng <code>Retry-After</code>)', 'Mọi <code>4xx</code> khác: yêu cầu sai thì thử lại vẫn sai (400, 401, 403, 404, 422…)'],
          ['Thao tác <strong>idempotent</strong>: <code>GET</code>, <code>PUT</code>, <code>DELETE</code> (bài 27)', '<code>POST</code> không idempotent (tạo đơn, thanh toán) trừ khi có <strong>Idempotency-Key</strong>'],
          ['Xung đột khoá lạc quan trên thao tác ngắn (bài 41)', 'Lỗi nghiệp vụ (hết hàng, vượt giới hạn)'],
        ]),
        warn('<strong>Retry thao tác không idempotent là cách nhanh nhất để trừ tiền hai lần.</strong> Nếu <code>POST /payments</code> hết thời gian chờ, bạn <em>không biết</em> server đã xử lý hay chưa. Chỉ retry nếu phía nhận hỗ trợ <code>Idempotency-Key</code> (gửi lại cùng khoá thì trả lại kết quả cũ).'),

        h('3. Spring Framework 7: resilience trong core'),
        p('Spring Framework 7 đưa <code>@Retryable</code> và <code>@ConcurrencyLimit</code> vào <strong>chính framework</strong>, không cần thư viện <em>spring-retry</em> riêng nữa (Spring Boot 4 đã bỏ quản lý phiên bản của spring-retry). Bật bằng <code>@EnableResilientMethods</code>:'),
        code(J`
@Configuration
@EnableResilientMethods                       // kích hoạt xử lý @Retryable và @ConcurrencyLimit (qua proxy, bài 22)
class ResilienceConfig { }

@Component
class IsbnLookup {

    @Retryable(includes = ExternalServiceUnavailableException.class,     // chỉ retry loại lỗi này (lỗi tạm thời)
               maxRetries = 3,                                           // 1 lần đầu + tối đa 3 lần thử lại = 4 lần gọi
               delay = 200, multiplier = 2, maxDelay = 2000,             // backoff luỹ thừa: 200ms, 400ms, 800ms… tối đa 2s
               jitter = 100)                                             // cộng ngẫu nhiên ±100ms để tránh đồng bộ
    public Optional<BookMetadata> find(String isbn) { … }

    @ConcurrencyLimit(10)                                                // tối đa 10 lời gọi ĐỒNG THỜI vào method này
    public byte[] downloadCover(String isbn) { … }
}
`),
        table(['Thuộc tính của <code>@Retryable</code>', 'Ý nghĩa'], [
          ['<code>includes</code> / <code>excludes</code>', 'Loại exception được/không được thử lại (mặc định: mọi exception)'],
          ['<code>maxRetries</code>', 'Số lần thử <em>lại</em> (mặc định 3); tổng số lần gọi = 1 + maxRetries'],
          ['<code>delay</code>', 'Chờ giữa các lần thử (mili-giây; mặc định 1 giây)'],
          ['<code>multiplier</code>, <code>maxDelay</code>', 'Hệ số nhân backoff và trần của thời gian chờ'],
          ['<code>jitter</code>', 'Độ ngẫu nhiên cộng/trừ vào mỗi lần chờ'],
          ['<code>predicate</code>', 'Điều kiện tuỳ chỉnh dựa trên exception (<code>MethodRetryPredicate</code>)'],
        ]),
        ul([
          '<code>@ConcurrencyLimit(1)</code> là một "khoá loại trừ lẫn nhau" đơn giản; <code>@ConcurrencyLimit(10)</code> là bulkhead cho phép 10 lời gọi cùng lúc, lời gọi thứ 11 <strong>chờ</strong>.',
          'Với kiểu trả về reactive (<code>Mono</code>/<code>Flux</code>), <code>@Retryable</code> gắn retry vào pipeline Reactor thay vì chặn luồng.',
          'Spring phát <code>MethodRetryEvent</code> cho mỗi lần exception: dùng để ghi log/metric đếm số lần thử lại (kiểm tra tên lớp và package trong Javadoc).',
          'Package của các annotation và lớp lõi (<code>RetryTemplate</code>, <code>RetryPolicy</code>…) có thể được IDE gợi ý; hãy đối chiếu với Javadoc của Spring Framework 7.',
        ]),
        h3('Thứ tự giữa retry và các annotation khác'),
        table(['Kết hợp', 'Kết quả'], [
          ['<code>@Retryable</code> + <code>@Transactional</code>', 'Retry <strong>bao ngoài</strong> transaction: <em>mỗi lần thử là một transaction mới</em> (đúng điều bài 41 cần cho xung đột khoá lạc quan)'],
          ['<code>@Retryable</code> + <code>@Cacheable</code>', 'Retry bao ngoài cache'],
          ['<code>@Async</code> + <code>@Retryable</code>', '<code>@Async</code> bao ngoài: tất cả các lần thử chạy trên cùng một luồng bất đồng bộ'],
        ]),
        note('Thứ tự giữa các advice có thể chỉnh bằng <code>@EnableResilientMethods(order = …)</code> (và <code>@EnableAsync(order = …)</code>). Khi gặp hành vi lạ, hãy kiểm tra thứ tự các proxy; nguyên nhân thường là self-invocation (bài 22, 41): <code>this.find()</code> trong cùng bean bỏ qua <code>@Retryable</code>.'),
        h3('Lập trình thay vì annotation: RetryTemplate'),
        code(J`
var policy = RetryPolicy.builder()
        .includes(ExternalServiceUnavailableException.class)
        .maxRetries(4)
        .delay(Duration.ofMillis(100))
        .multiplier(2)
        .maxDelay(Duration.ofSeconds(1))
        .jitter(Duration.ofMillis(10))
        .build();

var retryTemplate = new RetryTemplate(policy);          // new RetryTemplate() dùng mặc định: 3 lần thử lại, chờ 1 giây

BookMetadata metadata = retryTemplate.execute(() -> isbnApi.byIsbn(isbn));
// invoke(...) ném lại exception gốc; execute(...) ném RetryException chứa mọi lần thất bại
`),
        tip('Dùng <code>@Retryable</code> khi quy tắc đơn giản và gắn được lên method. Dùng <code>RetryTemplate</code> khi cần retry <em>một đoạn</em> code, thay đổi chính sách động, hoặc retry ngoài bean do Spring quản lý.'),

        h('4. Backoff, jitter và retry storm'),
        code(J`
Không backoff: 1000 client cùng lỗi ở t=0 → cùng thử lại ở t=1s, 2s, 3s … → dịch vụ vừa hồi phục lại bị đập sập lần nữa.
Backoff luỹ thừa + jitter: các lần thử lại rải đều theo thời gian, dịch vụ có "thời gian thở".
`, { lang: 'text' }),
        warn('<strong>Khuếch đại retry giữa các tầng:</strong> nếu A gọi B gọi C, mỗi tầng retry 3 lần, một lỗi ở C có thể tạo ra 4 × 4 × 4 = 64 lời gọi tới C. Chỉ retry ở <strong>một tầng</strong> (thường tầng gần lỗi nhất hoặc ngoài cùng), đặt <em>ngân sách</em> tổng, và luôn có <strong>deadline tổng</strong> nhỏ hơn timeout của người gọi bạn.'),
        ul([
          '<strong>Tôn trọng <code>Retry-After</code></strong> khi dịch vụ đích gửi (429/503).',
          '<strong>Giới hạn chặt:</strong> 2–4 lần thử lại là đủ; retry vô hạn chỉ che giấu sự cố.',
          '<strong>Ghi log/metric</strong> mỗi lần retry: tỷ lệ retry tăng đột biến là tín hiệu sớm của sự cố.',
          '<strong>Phối hợp timeout:</strong> tổng thời gian của mọi lần thử + thời gian chờ không được vượt timeout của client gọi bạn, nếu không client đã bỏ đi trong khi bạn vẫn đang retry (lãng phí tài nguyên).',
        ]),

        h('5. Circuit breaker và fallback'),
        p('<strong>Circuit breaker</strong> theo dõi tỷ lệ lỗi: khi vượt ngưỡng nó "mở mạch" và <em>từ chối ngay</em> các lời gọi (không chờ timeout) trong một khoảng thời gian, rồi thử lại từ từ (<em>half-open</em>). Nó bảo vệ cả hai phía: bạn không treo luồng, và dịch vụ hỏng có thời gian hồi phục.'),
        code(J`
ĐÓNG (bình thường) ──tỷ lệ lỗi vượt ngưỡng──► MỞ (từ chối ngay, trả lỗi/fallback)
       ▲                                           │ hết thời gian chờ
       └────── thành công ──── NỬA MỞ (cho vài lời gọi thử) ◄┘
                                       │ thất bại → quay lại MỞ
`, { lang: 'text' }),
        note('Spring Framework 7 core <strong>không có</strong> circuit breaker. Lựa chọn phổ biến là <strong>Resilience4j</strong> (qua Spring Cloud CircuitBreaker hoặc dùng trực tiếp). Hãy đối chiếu tài liệu của chúng với Boot 4 trước khi dùng. Với ứng dụng nhỏ, timeout + retry có giới hạn + bulkhead thường là đủ.'),
        code(J`
public BookMetadata metadataOrFallback(String isbn) {
    try {
        return isbnLookup.find(isbn).orElseGet(() -> BookMetadata.unknown(isbn));
    } catch (ExternalServiceException ex) {
        log.warn("ISBN service lỗi, dùng dữ liệu rút gọn cho {}", isbn, ex);
        return BookMetadata.unknown(isbn);                    // suy giảm có kiểm soát: vẫn tạo được tài liệu, thiếu metadata
    }
}
`),
        ul([
          '<strong>Fallback phải có nghĩa nghiệp vụ</strong>: dữ liệu cache cũ, giá trị mặc định, tính năng ẩn đi; không trả dữ liệu sai âm thầm.',
          'Quyết định <strong>"thất bại thì sao?"</strong> cho từng phụ thuộc <em>trước</em> khi viết code: nó là quyết định sản phẩm, không phải kỹ thuật.',
          'Phân biệt phụ thuộc <em>thiết yếu</em> (không có thì không phục vụ được: trả lỗi nhanh) và <em>tuỳ chọn</em> (có thì tốt: suy giảm).',
        ]),

        h('6. Kiểm thử retry'),
        code(J`
@Test
void retriesTransientFailuresThenSucceeds() {
    // WireMock: hai lần đầu trả 503, lần thứ ba trả 200
    stubFor(get("/books/9780132350884").inScenario("flaky").whenScenarioStateIs(STARTED)
            .willReturn(serverError()).willSetStateTo("second"));
    stubFor(get("/books/9780132350884").inScenario("flaky").whenScenarioStateIs("second")
            .willReturn(serverError()).willSetStateTo("third"));
    stubFor(get("/books/9780132350884").inScenario("flaky").whenScenarioStateIs("third")
            .willReturn(okJson("{\"isbn13\":\"9780132350884\",\"bookTitle\":\"Clean Code\"}")));

    assertThat(isbnLookup.find("9780132350884")).isPresent();
    verify(3, getRequestedFor(urlEqualTo("/books/9780132350884")));           // đúng 3 lần gọi
}

@Test
void doesNotRetryClientErrors() {
    stubFor(get("/books/bad").willReturn(badRequest()));
    assertThatThrownBy(() -> isbnLookup.find("bad")).isInstanceOf(ExternalServiceException.class);
    verify(1, getRequestedFor(urlEqualTo("/books/bad")));                      // 4xx: chỉ 1 lần gọi
}
`),
        tip('Đặt <code>delay</code> nhỏ trong cấu hình test (qua placeholder trong <code>@Retryable</code> hoặc thuộc tính) để test chạy nhanh. Kiểm thử ba tình huống: lỗi tạm thời rồi thành công, lỗi kéo dài (đúng số lần thử rồi mới thất bại), và lỗi không được retry.'),
      ],
      summary: [
        'Timeout là nền tảng; retry chỉ cho lỗi tạm thời và thao tác idempotent; <code>POST</code> cần <code>Idempotency-Key</code>.',
        'Spring 7: <code>@EnableResilientMethods</code>, <code>@Retryable</code> (<code>maxRetries</code>, <code>delay</code>, <code>multiplier</code>, <code>jitter</code>, <code>includes</code>), <code>@ConcurrencyLimit</code>, <code>RetryTemplate</code>; retry bao ngoài transaction.',
        'Backoff luỹ thừa + jitter để tránh retry storm; retry ở một tầng, có deadline tổng.',
        'Circuit breaker không có trong core (dùng Resilience4j); fallback phải có nghĩa nghiệp vụ.',
        'Kiểm thử đúng số lần gọi: thành công sau lỗi tạm thời, thất bại sau hết lượt, không retry 4xx.',
      ],
      exercises: [
        { title: 'Retry có điều kiện', desc: 'Thêm <code>@EnableResilientMethods</code> và <code>@Retryable</code> cho <code>IsbnLookup.find</code> chỉ với lỗi tạm thời (<code>ExternalServiceUnavailableException</code>). Chứng minh bằng WireMock: 503 → thử lại; 400 → không thử lại.', hint: 'Phân loại exception ngay ở lớp client: 5xx/timeout → <code>Unavailable</code>, 4xx → lỗi khác.' },
        { title: 'Tính đúng số lần gọi', desc: 'Với <code>maxRetries = 3</code> và dịch vụ luôn lỗi, đếm số request tới dịch vụ giả và thời gian tổng. Đối chiếu với công thức delay × multiplier.', hint: 'Tổng lần gọi = 1 + 3 = 4; thời gian ≈ 200 + 400 + 800 ms (cộng/trừ jitter).' },
        { title: 'Bulkhead', desc: 'Dùng <code>@ConcurrencyLimit(3)</code> cho một method gọi chậm (500 ms). Chạy 20 luồng ảo cùng gọi và đo thời gian tổng, giải thích kết quả (các lời gọi xếp hàng).', hint: 'Thời gian ≈ ⌈20/3⌉ × 500 ms. So với không giới hạn.' },
        { title: 'Khuếch đại retry', desc: 'Mô phỏng ba dịch vụ A → B → C, mỗi tầng retry 3 lần, C luôn lỗi. Đếm số lời gọi tới C. Sau đó sửa để chỉ một tầng retry và đo lại.', hint: 'Mục tiêu: nhìn thấy 64 lời gọi trước khi sửa.' },
      ],
      quiz: [
        { q: 'Vì sao không nên tự động retry <code>POST /payments</code>?', options: ['POST chạy chậm', 'Có thể đã được xử lý trước khi timeout nên retry gây trừ tiền hai lần, trừ khi có Idempotency-Key', 'POST không thể retry về mặt kỹ thuật', 'Spring cấm'], answer: 1, explain: 'Hết thời gian chờ không cho biết server đã xử lý chưa; thao tác không idempotent phải có khoá chống trùng.' },
        { q: 'Với <code>@Retryable(maxRetries = 3)</code>, tổng số lần method được gọi tối đa là?', options: ['3', '4', '2', '1'], answer: 1, explain: '1 lần đầu + tối đa 3 lần thử lại.' },
        { q: 'Jitter giúp tránh vấn đề gì?', options: ['Lỗi biên dịch', 'Nhiều client cùng thử lại đồng thời (retry storm) làm sập lại dịch vụ vừa hồi phục', 'Rò rỉ bộ nhớ', 'Lỗi CORS'], answer: 1, explain: 'Độ ngẫu nhiên rải các lần thử lại theo thời gian.' },
        { q: '<code>@Retryable</code> kết hợp <code>@Transactional</code>: mỗi lần thử có transaction riêng không?', options: ['Không, dùng chung một transaction', 'Có, vì retry bao ngoài transaction nên mỗi lần thử mở transaction mới', 'Tuỳ cấu hình DB', 'Chỉ khi readOnly'], answer: 1, explain: 'Hành vi này là điều cần cho việc thử lại xung đột khoá lạc quan.' },
      ],
    },

    /* ───────────────────────── BÀI 53 ───────────────────────── */
    53: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Hiểu mô hình reactive: Reactive Streams, Mono/Flux, backpressure, vì sao "không chặn" lại quan trọng',
        'Viết controller WebFlux và dùng WebClient cho các lời gọi song song',
        'Nhận biết các cạm bẫy: chặn luồng sự kiện, mất ngữ cảnh, khó debug',
        'Quyết định có cần WebFlux hay không so với Spring MVC + virtual threads',
      ],
      blocks: [
        h('1. Reactive là gì, và vì sao có nó'),
        p('Mô hình quen thuộc (Spring MVC): <strong>một luồng cho một request</strong>; khi chờ database hay HTTP, luồng đó <em>đứng chờ</em>. Với hàng chục nghìn kết nối đồng thời, bạn cần hàng chục nghìn luồng. <strong>Reactive / non-blocking</strong> giải quyết bằng cách dùng <em>ít luồng</em> (xấp xỉ số nhân CPU) chạy một <em>vòng lặp sự kiện</em>: khi một thao tác I/O đang chờ, luồng được giao việc khác và quay lại khi dữ liệu sẵn sàng.'),
        code(J`
MVC (chặn)                            WebFlux (không chặn)
request ─► luồng 1 ─ DB… chờ …─►      request ─► luồng A ─ gửi truy vấn DB ─► (rảnh, nhận việc khác)
request ─► luồng 2 ─ HTTP… chờ …─►                       ◄─ có kết quả → luồng B tiếp tục xử lý
(N request chờ = N luồng bị giữ)      (N request chờ = vẫn chỉ vài luồng)
`, { lang: 'text' }),
        ul([
          '<strong>Reactive Streams</strong> là chuẩn cho dòng dữ liệu bất đồng bộ có <strong>backpressure</strong>: bên nhận báo cho bên gửi biết nó xử lý được bao nhiêu, tránh bị "ngập".',
          'Thư viện của Spring là <strong>Project Reactor</strong>: <code>Mono&lt;T&gt;</code> = 0 hoặc 1 phần tử (kết quả tương lai), <code>Flux&lt;T&gt;</code> = 0 đến N phần tử (dòng).',
          'Reactive <strong>không làm ứng dụng chạy nhanh hơn</strong>: nó cho phép phục vụ nhiều kết nối đồng thời với ít luồng và ít bộ nhớ hơn.',
        ]),

        h('2. Mono và Flux'),
        code(J`
Mono<String> one = Mono.just("An");
Flux<Integer> many = Flux.range(1, 5);

Flux<String> names = Flux.just("an", "binh", "chi")
        .map(String::toUpperCase)                       // biến đổi từng phần tử
        .filter(n -> n.length() > 2)
        .flatMap(this::loadProfileAsync)                // mỗi phần tử gọi một thao tác bất đồng bộ trả Mono
        .timeout(Duration.ofSeconds(2))
        .onErrorResume(ex -> Flux.empty());             // lỗi thì thay bằng dòng rỗng

Mono<Pair> both = Mono.zip(userMono, ordersMono, Pair::new);        // chạy SONG SONG, ghép kết quả khi cả hai xong
`),
        warn('<strong>Không có gì xảy ra nếu không subscribe.</strong> Mono/Flux chỉ <em>mô tả</em> một quy trình; nó chạy khi có ai đó <code>subscribe</code>. Trong WebFlux, framework tự subscribe khi bạn trả Mono/Flux từ controller. Nếu bạn gọi một method trả <code>Mono</code> rồi bỏ qua kết quả, nó <strong>không bao giờ chạy</strong>.'),
        table(['Toán tử', 'Ý nghĩa', 'Tương đương quen thuộc'], [
          ['<code>map</code>', 'Biến đổi đồng bộ từng phần tử', '<code>Stream.map</code>'],
          ['<code>flatMap</code>', 'Mỗi phần tử → một Mono/Flux, gộp kết quả (không giữ thứ tự)', '<code>CompletableFuture.thenCompose</code>'],
          ['<code>filter</code>, <code>take</code>, <code>buffer</code>', 'Lọc, giới hạn, gom nhóm', 'Stream'],
          ['<code>zip</code>', 'Ghép kết quả của nhiều nguồn chạy song song', '<code>thenCombine</code>'],
          ['<code>onErrorResume</code>, <code>onErrorReturn</code>', 'Thay thế khi có lỗi', '<code>exceptionally</code>'],
          ['<code>timeout</code>, <code>retryWhen</code>', 'Giới hạn thời gian, thử lại có điều kiện', 'Bài 52'],
        ]),

        h('3. Controller WebFlux và WebClient'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-webflux</artifactId>          <!-- máy chủ không chặn (Reactor Netty mặc định) + WebClient -->
</dependency>
`, { lang: 'xml' }),
        code(J`
@RestController
@RequestMapping("/api/dashboard")
class DashboardController {

    private final WebClient isbnClient;
    private final WebClient reviewsClient;

    DashboardController(WebClient.Builder builder) {
        this.isbnClient = builder.baseUrl("https://isbn.example.com").build();
        this.reviewsClient = builder.baseUrl("https://reviews.example.com").build();
    }

    @GetMapping("/{isbn}")
    Mono<Dashboard> dashboard(@PathVariable String isbn) {
        Mono<BookInfo> book = isbnClient.get().uri("/books/{isbn}", isbn)
                .retrieve().bodyToMono(BookInfo.class)
                .timeout(Duration.ofSeconds(2));

        Mono<List<Review>> reviews = reviewsClient.get().uri("/books/{isbn}/reviews", isbn)
                .retrieve().bodyToFlux(Review.class).collectList()
                .timeout(Duration.ofSeconds(2))
                .onErrorReturn(List.of());                                  // reviews hỏng: vẫn hiện thông tin sách

        return Mono.zip(book, reviews, Dashboard::new);                     // hai lời gọi chạy SONG SONG
    }

    @GetMapping(value = "/ticker", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    Flux<String> ticker() {                                                 // dòng dữ liệu liên tục (SSE, bài 54)
        return Flux.interval(Duration.ofSeconds(1)).map(i -> "tick " + i);
    }
}
`, { title: 'Hai lời gọi song song mà không cần quản lý luồng' }),
        ul([
          'Controller WebFlux dùng cùng annotation với MVC (<code>@GetMapping</code>, <code>@RequestBody</code>…), chỉ khác kiểu trả về (<code>Mono</code>/<code>Flux</code>). Ngoài ra còn có <em>functional endpoints</em> (<code>RouterFunction</code>) kiểu lambda.',
          '<code>WebClient</code> là client không chặn. Thứ tự tự chọn của thư viện HTTP: Reactor Netty, Jetty, Apache HttpClient, JDK. Starter: <code>spring-boot-starter-webflux</code> (đã có Reactor Netty) và <code>spring-boot-starter-webclient</code> (WebClient trong ứng dụng không phải WebFlux).',
          '<code>WebClient</code> cũng cần timeout, như mọi client (bài 51). Bạn có thể dùng <code>WebClient</code> trong ứng dụng Spring MVC và <code>.block()</code> ở biên, nhưng khi đó hãy cân nhắc <code>RestClient</code>.',
        ]),

        h('4. Các cạm bẫy của reactive'),
        table(['Cạm bẫy', 'Hậu quả', 'Hướng xử lý'], [
          ['<strong>Gọi API chặn</strong> (JDBC, JPA, <code>Thread.sleep</code>, <code>.block()</code>) trong luồng sự kiện', 'Chặn một trong vài luồng ít ỏi: cả ứng dụng đứng', 'Dùng thư viện không chặn (R2DBC, WebClient); nếu bắt buộc, đẩy sang pool riêng bằng <code>publishOn(Schedulers.boundedElastic())</code>'],
          ['Quên <code>subscribe</code> / không trả Mono về', 'Thao tác không chạy', 'Luôn trả về Mono/Flux cho framework'],
          ['Mất ngữ cảnh (MDC, SecurityContext, trace id)', 'Log không có <code>requestId</code>, mất người dùng', 'Dùng Reactor Context và thư viện context-propagation của Micrometer; MDC dựa trên ThreadLocal không đi theo'],
          ['Stack trace vô nghĩa', 'Khó debug', '<code>checkpoint()</code>, <code>Hooks.onOperatorDebug()</code> (chậm) khi điều tra'],
          ['JPA/Hibernate', 'Chặn và dùng ThreadLocal/lazy loading', 'Không dùng JPA với WebFlux; dùng Spring Data R2DBC hoặc MongoDB reactive'],
          ['Tiêu thụ không giới hạn', 'Hết bộ nhớ', 'Dùng backpressure, <code>limitRate</code>, <code>buffer</code>'],
        ]),
        code(J`
// Bao một thao tác CHẶN để không làm nghẹt luồng sự kiện
Mono<Report> report = Mono.fromCallable(() -> blockingReportService.generate(id))      // code chặn (JDBC…)
        .subscribeOn(Schedulers.boundedElastic());                                    // chạy trên pool dành cho việc chặn
`),
        code(J`
// Kiểm thử bằng StepVerifier và WebTestClient
StepVerifier.create(service.latest(3))
        .expectNextMatches(item -> item.title().startsWith("A"))
        .expectNextCount(2)
        .verifyComplete();

webTestClient.get().uri("/api/dashboard/9780132350884").exchange()
        .expectStatus().isOk()
        .expectBody().jsonPath("$.book.title").isEqualTo("Clean Code");
`),

        h('5. WebFlux hay MVC + virtual threads?'),
        p('Trước Java 21, nếu bạn cần phục vụ rất nhiều kết nối I/O đồng thời, WebFlux là cách duy nhất. <strong>Virtual threads (bài 19, 58) thay đổi bài toán</strong>: bạn vẫn viết code đồng bộ dễ đọc, dễ debug, tương thích với JPA/JDBC, mà không còn bị giới hạn số luồng.'),
        table(['', 'Spring MVC + virtual threads', 'Spring WebFlux'], [
          ['Phong cách code', 'Tuần tự, quen thuộc', 'Pipeline Mono/Flux: đường cong học dốc'],
          ['Debug / stack trace', 'Bình thường', 'Khó'],
          ['JPA, JDBC, thư viện chặn', 'Dùng bình thường', 'Phải đổi sang R2DBC hoặc đẩy sang pool riêng'],
          ['Streaming dữ liệu, backpressure thật sự', 'Hạn chế', '<strong>Mạnh</strong>: Reactive Streams từ đầu đến cuối'],
          ['Số kết nối đồng thời cực lớn, ít CPU mỗi kết nối (gateway, proxy, chat)', 'Tốt', 'Rất tốt'],
          ['Hệ sinh thái hiện có (đội, thư viện)', 'Phần lớn ứng dụng', 'Khi toàn bộ stack đã reactive'],
        ]),
        note('Lời khuyên thực dụng: <strong>dự án mới dùng Spring MVC + virtual threads</strong>, trừ khi bạn có nhu cầu streaming/backpressure thật sự hoặc stack của bạn đã hoàn toàn reactive (ví dụ API gateway, dịch vụ đọc từ nhiều nguồn reactive). Tài liệu hướng dẫn chọn giữa MVC và WebFlux của Spring được viết từ trước thời virtual threads, nên hãy cân nhắc phần này khi đọc. Hai mô hình có thể cùng tồn tại trong một hệ thống (mỗi dịch vụ một lựa chọn).'),
      ],
      summary: [
        'Reactive = ít luồng, không chặn, có backpressure; không làm code nhanh hơn mà cho phép nhiều kết nối đồng thời.',
        'Mono (0..1) và Flux (0..N); chỉ chạy khi có subscribe; <code>Mono.zip</code> chạy song song.',
        'Cạm bẫy lớn: gọi API chặn trong luồng sự kiện, mất MDC/SecurityContext, khó debug, không hợp JPA.',
        'Với dự án mới, ưu tiên MVC + virtual threads; chọn WebFlux khi cần streaming/backpressure hoặc stack đã reactive.',
      ],
      exercises: [
        { title: 'Dashboard song song', desc: 'Dựng endpoint WebFlux gọi hai dịch vụ giả (mỗi dịch vụ chậm 500 ms) bằng <code>WebClient</code> và <code>Mono.zip</code>. Chứng minh tổng thời gian ≈ 500 ms (không phải 1000 ms). Cho một nguồn lỗi và dùng <code>onErrorReturn</code> để suy giảm.', hint: 'Dùng WireMock với <code>withFixedDelay(500)</code>.' },
        { title: 'Làm nghẹt luồng sự kiện', desc: 'Trong một handler WebFlux, thêm <code>Thread.sleep(2000)</code>. Gửi 50 request đồng thời và quan sát độ trễ tăng vọt; sau đó sửa bằng <code>Mono.fromCallable(...).subscribeOn(Schedulers.boundedElastic())</code>.', hint: 'Đây là lỗi kinh điển nhất của người mới dùng WebFlux.' },
        { title: 'Viết cùng việc bằng MVC + virtual threads', desc: 'Cài đặt lại dashboard ở bài tập 1 bằng Spring MVC + <code>RestClient</code> + virtual threads (hai lời gọi song song bằng <code>StructuredTaskScope</code> hoặc <code>CompletableFuture</code>). So sánh độ dài code, độ dễ đọc và hiệu năng.', hint: 'Bài 19–20 cho các công cụ song song hoá. Ghi lại nhận xét trong README.' },
        { title: 'Test reactive', desc: 'Viết <code>StepVerifier</code> cho một service trả <code>Flux</code> và <code>WebTestClient</code> cho controller. Thử một test kiểm tra timeout bằng <code>StepVerifier.withVirtualTime</code>.', hint: 'Virtual time giúp test timeout mà không phải chờ thật.' },
      ],
      quiz: [
        { q: 'Điều gì xảy ra nếu bạn gọi một method trả <code>Mono</code> rồi bỏ qua kết quả?', options: ['Nó chạy ngay', 'Không chạy: Mono chỉ chạy khi có subscribe', 'Ném exception', 'Chạy trên luồng khác'], answer: 1, explain: 'Mono/Flux mô tả quy trình, chỉ thực thi khi được subscribe.' },
        { q: 'Vì sao gọi <code>Thread.sleep</code> hay JDBC trực tiếp trong handler WebFlux là nguy hiểm?', options: ['Vì chậm hơn một chút', 'Nó chặn một trong vài luồng sự kiện ít ỏi, làm cả ứng dụng nghẹt', 'Vì không biên dịch', 'Vì thiếu starter'], answer: 1, explain: 'Phải dùng thư viện không chặn hoặc đẩy việc chặn sang pool riêng.' },
        { q: 'Khi nào WebFlux vẫn là lựa chọn tốt dù đã có virtual threads?', options: ['Luôn luôn', 'Khi cần streaming/backpressure thật sự hoặc toàn bộ stack đã reactive', 'Khi dùng JPA', 'Khi muốn code dễ debug hơn'], answer: 1, explain: 'Virtual threads giải quyết số luồng; backpressure end-to-end vẫn là thế mạnh của reactive.' },
        { q: '<code>Mono.zip(a, b, f)</code> làm gì?', options: ['Chạy a rồi b tuần tự', 'Chạy a và b song song, ghép kết quả khi cả hai xong', 'Chỉ lấy a', 'Nén dữ liệu'], answer: 1, explain: 'Hai nguồn độc lập được subscribe đồng thời.' },
      ],
    },

  });
})();
