(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 34 ───────────────────────── */
    34: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Xử lý lỗi tập trung bằng @RestControllerAdvice và @ExceptionHandler',
        'Trả lỗi đúng chuẩn Problem Details (RFC 9457) với ProblemDetail',
        'Ánh xạ exception nghiệp vụ sang status code có ý nghĩa',
        'Chuẩn hoá lỗi validation; không lộ thông tin nhạy cảm; ghi log đúng mức',
      ],
      blocks: [
        h('1. Vì sao cần xử lý lỗi tập trung?'),
        p('Nếu để mặc định, một <code>ItemNotFoundException</code> sẽ thành <code>500</code> với trang lỗi khó đọc. Nếu mỗi controller tự <code>try/catch</code>, lỗi mỗi nơi một kiểu và code lặp lại. Giải pháp: <strong>service ném exception nghiệp vụ có nghĩa, và một lớp duy nhất chuyển chúng thành phản hồi HTTP</strong> theo định dạng thống nhất (bài 27).'),
        code(J`
Controller ─► Service ─► throw new ItemNotFoundException("B001")
                                     │ (exception lan lên)
                                     ▼
              @RestControllerAdvice  ──►  404 + application/problem+json
`, { lang: 'text' }),

        h('2. Exception nghiệp vụ'),
        code(J`
// Lớp cha chung, unchecked (bài 11): dễ lan truyền, không bắt buộc try/catch
public abstract class LibraryException extends RuntimeException {
    protected LibraryException(String message) { super(message); }
}

public class ItemNotFoundException extends LibraryException {
    public ItemNotFoundException(String id) { super("Không tìm thấy tài liệu " + id); }
}
public class ItemUnavailableException extends LibraryException { … }       // đã có người mượn
public class LoanLimitExceededException extends LibraryException { … }     // vượt giới hạn
public class DuplicateEmailException extends LibraryException { … }
`),
        table(['Exception', 'Status', 'Lý do'], [
          ['<code>ItemNotFoundException</code>', '404', 'Không có tài nguyên'],
          ['<code>ItemUnavailableException</code>', '409', 'Xung đột với trạng thái hiện tại'],
          ['<code>DuplicateEmailException</code>', '409', 'Trùng dữ liệu duy nhất'],
          ['<code>LoanLimitExceededException</code>', '422', 'Đúng cú pháp nhưng vi phạm quy tắc nghiệp vụ'],
          ['Vi phạm validation DTO', '400', 'Dữ liệu vào sai hình thức'],
          ['Lỗi không lường trước', '500', 'Lỗi của server, không lộ chi tiết'],
        ]),

        h('3. @RestControllerAdvice và ProblemDetail'),
        code(J`
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ItemNotFoundException.class)
    ProblemDetail notFound(ItemNotFoundException ex) {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setTitle("Không tìm thấy tài nguyên");
        pd.setType(URI.create("https://example.com/problems/not-found"));
        return pd;
    }

    @ExceptionHandler({ItemUnavailableException.class, DuplicateEmailException.class})
    ProblemDetail conflict(LibraryException ex) {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        pd.setTitle("Xung đột dữ liệu");
        return pd;
    }

    @ExceptionHandler(LoanLimitExceededException.class)
    ProblemDetail businessRule(LoanLimitExceededException ex) {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage());
        pd.setTitle("Vi phạm quy tắc nghiệp vụ");
        return pd;
    }

    // Chốt chặn cuối: KHÔNG lộ chi tiết nội bộ ra ngoài
    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception ex) {
        String errorId = UUID.randomUUID().toString();
        log.error("Lỗi không lường trước, errorId={}", errorId, ex);          // chi tiết nằm ở LOG
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                "Đã xảy ra lỗi. Mã tham chiếu: " + errorId);                    // người dùng chỉ thấy mã để báo cáo
        pd.setTitle("Lỗi máy chủ");
        return pd;
    }
}
`, { title: 'ApiExceptionHandler.java' }),
        code(J`
HTTP/1.1 404
Content-Type: application/problem+json

{
  "type": "https://example.com/problems/not-found",
  "title": "Không tìm thấy tài nguyên",
  "status": 404,
  "detail": "Không tìm thấy tài liệu B001",
  "instance": "/api/items/B001"
}
`, { lang: 'json' }),
        note('<code>instance</code> được Spring tự điền bằng đường dẫn request. <code>ProblemDetail</code> cho phép thêm field mở rộng bằng <code>pd.setProperty("key", value)</code>. Kế thừa <code>ResponseEntityExceptionHandler</code> giúp các exception chuẩn của Spring MVC (sai method, sai media type, thiếu tham số, body không đọc được…) cũng được trả theo cùng định dạng Problem Details.'),
        tip('Chỉ muốn Problem Details cho các lỗi chuẩn của MVC mà không viết handler? Bật <code>spring.mvc.problemdetails.enabled=true</code>. Khi đã viết <code>@RestControllerAdvice</code> kế thừa <code>ResponseEntityExceptionHandler</code> như trên, bạn kiểm soát được cả hai nhóm.'),

        h('4. Lỗi validation'),
        code(J`
@Override
protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
        HttpHeaders headers, HttpStatusCode status, WebRequest request) {

    var errors = ex.getBindingResult().getFieldErrors().stream()
            .map(fe -> Map.of("field", fe.getField(),
                              "message", String.valueOf(fe.getDefaultMessage())))
            .toList();

    var pd = ProblemDetail.forStatusAndDetail(status, "Dữ liệu gửi lên không hợp lệ");
    pd.setTitle("Validation failed");
    pd.setProperty("errors", errors);
    return handleExceptionInternal(ex, pd, headers, status, request);
}
`),
        code(J`
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 400,
  "detail": "Dữ liệu gửi lên không hợp lệ",
  "instance": "/api/items",
  "errors": [
    { "field": "title",    "message": "must not be blank" },
    { "field": "loanDays", "message": "must be less than or equal to 90" }
  ]
}
`, { lang: 'json' }),
        p('Với ràng buộc đặt trên tham số đơn (<code>@RequestParam @Min(1) int size</code>), Spring 6.1+ ném <code>HandlerMethodValidationException</code>; <code>ResponseEntityExceptionHandler</code> có sẵn phương thức <code>handleHandlerMethodValidationException</code> để bạn ghi đè tương tự.'),
        tip('Thông báo mặc định của validation là tiếng Anh. Bạn có thể đặt <code>message = "{item.title.required}"</code> trên annotation và cung cấp file <code>messages_vi.properties</code> để trả thông báo theo ngôn ngữ của client (<code>Accept-Language</code>).'),

        h('5. Những điều không được quên'),
        ul([
          '<strong>Không lộ stack trace, câu SQL, đường dẫn file</strong> trong phản hồi. Mặc định Boot đã tắt (<code>server.error.include-stacktrace=never</code>); giữ nguyên.',
          '<strong>Log đúng mức:</strong> 4xx do client là bình thường (log <code>INFO/WARN</code> ngắn, không stack trace); 5xx là lỗi của bạn (log <code>ERROR</code> kèm stack trace và <code>errorId</code>).',
          '<strong>Đừng dùng 404 để che</strong> lỗi phân quyền ở mọi nơi: với tài nguyên người khác sở hữu, trả 404 thay 403 là có chủ đích để không tiết lộ sự tồn tại; hãy quyết định chính sách và áp dụng nhất quán.',
          '<strong>Một exception, một ý nghĩa.</strong> Đừng ném <code>RuntimeException("lỗi")</code> chung chung; đặt tên để handler (và người đọc log) hiểu được.',
          '<strong>Test:</strong> mỗi exception → status → body cần có test (bài 59).',
        ]),
        code(J`
// Cách khác khi chỉ cần gắn status cho một exception rất đơn giản
@ResponseStatus(HttpStatus.NOT_FOUND)
class ReportNotFoundException extends RuntimeException { … }

// Hoặc ném thẳng ra từ code bất kỳ
throw new ErrorResponseException(HttpStatus.CONFLICT, ProblemDetail.forStatus(HttpStatus.CONFLICT), null);
`),
      ],
      summary: [
        'Service ném exception nghiệp vụ; <code>@RestControllerAdvice</code> chuyển thành phản hồi HTTP thống nhất.',
        '<code>ProblemDetail</code> (RFC 9457) là định dạng lỗi chuẩn: <code>type/title/status/detail/instance</code> + mở rộng.',
        'Có chốt chặn <code>Exception.class</code> trả 500 chung chung, log chi tiết kèm mã tham chiếu.',
        'Validation lỗi trả danh sách field + message; không lộ stack trace; log 4xx nhẹ, 5xx đầy đủ.',
      ],
      exercises: [
        { title: 'Handler cho Library', desc: 'Cài đặt <code>ApiExceptionHandler</code> cho 4 exception nghiệp vụ và chốt chặn. Dùng curl để kiểm chứng từng status code và nội dung body.', hint: 'Cho <code>ItemService.get</code> ném <code>ItemNotFoundException</code> với id không tồn tại.' },
        { title: 'Lỗi validation đẹp', desc: 'Ghi đè <code>handleMethodArgumentNotValid</code> như trên. Thêm xử lý cho <code>HandlerMethodValidationException</code> (tham số <code>@RequestParam</code> sai) và cho JSON không đọc được (<code>HttpMessageNotReadableException</code>).', hint: 'Gửi JSON thiếu dấu ngoặc để kích hoạt lỗi đọc body.' },
        { title: 'Mã tham chiếu lỗi', desc: 'Với lỗi 500, sinh <code>errorId</code> đặt vào cả log (<code>ERROR</code> + stack trace) và response. Kiểm tra bằng cách ném <code>NullPointerException</code> có chủ đích.', hint: 'Sau bài 37, đặt <code>errorId</code>/<code>requestId</code> vào MDC để mọi dòng log của request đó có cùng mã.' },
        { title: 'Test lỗi', desc: 'Viết test (MockMvc hoặc <code>RestTestClient</code>, sơ lược; bài 59 sẽ đào sâu) kiểm tra: id không tồn tại → 404 với <code>application/problem+json</code>; body sai → 400 có danh sách <code>errors</code>.', hint: 'Kiểm tra <code>$.status</code>, <code>$.title</code>, <code>$.errors[0].field</code> bằng JSONPath.' },
      ],
      quiz: [
        { q: 'Vì sao nên có handler cuối cùng cho <code>Exception.class</code>?', options: ['Để ẩn mọi lỗi', 'Để lỗi không lường trước trả 500 chung chung, không lộ chi tiết nội bộ, và vẫn được log đầy đủ', 'Để tăng tốc', 'Để thay thế validation'], answer: 1, explain: 'Chi tiết kỹ thuật nằm trong log; người dùng chỉ nhận thông điệp an toàn kèm mã tham chiếu.' },
        { q: 'Content-Type của phản hồi lỗi theo RFC 9457 là?', options: ['<code>application/json</code> bắt buộc', '<code>application/problem+json</code>', '<code>text/plain</code>', '<code>application/error</code>'], answer: 1, explain: '<code>ProblemDetail</code> được trả với media type <code>application/problem+json</code>.' },
        { q: '<code>LoanLimitExceededException</code> (vượt giới hạn mượn) hợp lý nhất với status nào?', options: ['200', '404', '422 (hoặc 409 tuỳ chính sách, nhưng nhất quán)', '500'], answer: 2, explain: 'Request đúng cú pháp nhưng vi phạm quy tắc nghiệp vụ; điều quan trọng là có chính sách rõ ràng và áp dụng nhất quán.' },
      ],
    },

    /* ───────────────────────── BÀI 35 ───────────────────────── */
    35: {
      time: '80 phút', level: 'Nâng cao',
      goals: [
        'Hiểu khi nào cần versioning API và những thay đổi nào KHÔNG cần phiên bản mới',
        'Dùng thuộc tính version của @RequestMapping (Spring Framework 7) và cú pháp baseline "1.2+"',
        'Cấu hình chiến lược lấy version bằng Java config hoặc thuộc tính Boot',
        'Hiểu lỗi trả về, cách đánh dấu deprecation, và gọi API có version từ client/test',
      ],
      blocks: [
        h('1. Vấn đề: API đã công bố thì không "sửa tuỳ ý" được'),
        p('Khi đã có client (app di động, đối tác) dùng API của bạn, mọi thay đổi <strong>phá vỡ</strong> sẽ làm chúng hỏng, mà bạn thường không kiểm soát được khi nào họ cập nhật. Versioning cho phép phục vụ song song hành vi cũ và mới.'),
        table(['Thay đổi', 'Có phá vỡ client cũ?', 'Cần version mới?'], [
          ['Thêm field mới (tuỳ chọn) vào response', 'Không (client chuẩn bỏ qua field lạ)', 'Không'],
          ['Thêm endpoint mới', 'Không', 'Không'],
          ['Thêm tham số tuỳ chọn', 'Không', 'Không'],
          ['<strong>Xoá</strong> hoặc <strong>đổi tên</strong> field', 'Có', 'Có'],
          ['Đổi kiểu dữ liệu (<code>author</code>: String → List)', 'Có', 'Có'],
          ['Đổi ý nghĩa của field/giá trị', 'Có (âm thầm, nguy hiểm nhất)', 'Có'],
          ['Thêm tham số bắt buộc', 'Có', 'Có'],
        ]),
        tip('Cách rẻ nhất để versioning là <strong>không cần versioning</strong>: thiết kế để chỉ thêm, không bao giờ xoá/đổi nghĩa. Chỉ tạo phiên bản mới khi thật sự buộc phải phá vỡ.'),

        h('2. Spring Framework 7: version là tính năng gốc'),
        p('Trước đây bạn phải tự chế (<code>/v1/…</code> trong đường dẫn, <code>@RequestMapping(headers = …)</code>). Spring Framework 7 (nền của Boot 4) thêm thuộc tính <code>version</code> vào <code>@RequestMapping</code> và mọi dạng rút gọn (<code>@GetMapping</code>, <code>@PostMapping</code>…):'),
        code(J`
@RestController
@RequestMapping("/api/items")
class ItemController {

    @GetMapping(path = "/{id}", version = "1.0")          // chỉ khớp phiên bản 1.0
    ItemV1 getV1(@PathVariable String id) { … }            // { "author": "Robert Martin" }

    @GetMapping(path = "/{id}", version = "1.1+")          // baseline: 1.1 và các bản mới hơn được hỗ trợ
    ItemV2 getV2(@PathVariable String id) { … }            // { "authors": ["Robert Martin"] }
}
`),
        table(['Giá trị <code>version</code>', 'Khớp'], [
          ['<code>"1.2"</code> (cố định)', 'Chỉ đúng phiên bản 1.2'],
          ['<code>"1.2+"</code> (baseline)', 'Phiên bản 1.2 và các phiên bản được hỗ trợ cao hơn, cho tới khi có method ở version cao hơn'],
          ['(bỏ trống)', 'Khớp mọi phiên bản nhưng có độ ưu tiên thấp nhất: dành cho client có từ trước khi có versioning'],
        ]),
        p('Quy tắc chọn: trong các method có version nhỏ hơn hoặc bằng version của request, <strong>method có version cao nhất (gần nhất) thắng</strong>. Ví dụ với bốn method <code>(không version)</code>, <code>"1.1"</code>, <code>"1.2+"</code>, <code>"1.5"</code>:'),
        table(['Request', 'Method được chọn'], [
          ['1.1', '<code>"1.1"</code>'],
          ['1.3 (phải nằm trong tập version được hỗ trợ)', '<code>"1.2+"</code>'],
          ['1.5', '<code>"1.5"</code>'],
          ['1.6', 'Không khớp: lỗi 400 (<code>NotAcceptableApiVersionException</code>), vì method <code>"1.5"</code> là khớp chặt'],
        ]),
        note('Version được phân tích theo <strong>semantic version</strong> (major.minor.patch); phần thiếu mặc định là 0 (<code>"1.1"</code> = <code>1.1.0</code>). Các version được hỗ trợ mặc định được <em>phát hiện từ chính các mapping</em>; bạn có thể tắt việc đó và liệt kê tường minh.'),

        h('3. Cấu hình: lấy version từ đâu?'),
        code(J`
@Configuration
class WebConfig implements WebMvcConfigurer {

    @Override
    public void configureApiVersioning(ApiVersionConfigurer configurer) {
        configurer.useRequestHeader("API-Version");        // client gửi:  API-Version: 1.1
    }
}
`),
        p('Trong Spring Boot bạn có thể cấu hình tương đương bằng thuộc tính, không cần viết class:'),
        code(J`
spring:
  mvc:
    apiversion:
      default: 1.0.0                # dùng khi client không gửi version
      use:
        header: API-Version         # lấy version từ header này
`, { lang: 'yaml', title: 'application.yml' }),
        table(['Chiến lược', 'Ví dụ', 'Ưu', 'Nhược'], [
          ['<strong>Header</strong>', '<code>API-Version: 1.1</code>', 'URL sạch, cùng URL cho mọi bản', 'Khó thử trên trình duyệt; cần nhớ gửi header'],
          ['<strong>Đoạn đường dẫn</strong>', '<code>/api/v1/items</code>', 'Hiển thị rõ, dễ cache, dễ thử', 'URL thay đổi theo phiên bản'],
          ['<strong>Query parameter</strong>', '<code>/api/items?version=1.1</code>', 'Dễ thử', 'Dễ quên, dễ làm bẩn cache key'],
          ['<strong>Tham số media type</strong>', '<code>Accept: application/json;version=1.1</code>', 'Đúng tinh thần content negotiation', 'Khó dùng, ít công cụ hỗ trợ'],
        ]),
        warn('Cùng lúc chỉ chọn <strong>một</strong> chiến lược cho cả API để tránh mơ hồ. Muốn kết hợp nhiều nguồn (ví dụ header + query param), bạn phải tự viết <code>configureApiVersioning</code>; thuộc tính Boot chỉ cho cấu hình cơ bản. Tên chính xác của các phương thức cho đoạn đường dẫn, query param, media type và các tuỳ chọn như phiên bản bắt buộc/mặc định nằm trong Javadoc của <code>ApiVersionConfigurer</code>: hãy tra ở đó thay vì đoán.'),
        p('Bạn cũng có thể khai báo bean <code>ApiVersionResolver</code>, <code>ApiVersionParser</code>, <code>ApiVersionDeprecationHandler</code>; Boot sẽ tự đưa chúng vào cấu hình MVC.'),

        h('4. Khi version sai hoặc thiếu'),
        table(['Tình huống', 'Exception', 'Kết quả'], [
          ['Thiếu version mà version bắt buộc (mặc định)', '<code>MissingApiVersionException</code>', '400'],
          ['Version không được hỗ trợ', '<code>InvalidApiVersionException</code>', '400'],
          ['Không có method nào khớp', '<code>NotAcceptableApiVersionException</code>', '400'],
        ]),
        note('Mặc định version là <strong>bắt buộc</strong>. Nếu muốn client cũ (chưa gửi version) vẫn chạy, đặt version mặc định (thuộc tính <code>spring.mvc.apiversion.default</code>) hoặc để các method không có <code>version</code>. Các lỗi trên là exception chuẩn nên sẽ đi qua <code>ResponseEntityExceptionHandler</code> của bạn thành Problem Details (bài 34).'),

        h('5. Đánh dấu deprecation'),
        p('Khi sắp ngừng một phiên bản, hãy <strong>báo trước</strong> cho client bằng header chuẩn. Spring cung cấp <code>ApiVersionDeprecationHandler</code>; cài đặt có sẵn <code>StandardApiVersionDeprecationHandler</code> thêm các header <code>Deprecation</code>, <code>Sunset</code> (ngày ngừng hỗ trợ) và <code>Link</code> (trang hướng dẫn chuyển đổi) theo các chuẩn RFC 9745 / RFC 8594.'),
        code(J`
HTTP/1.1 200
Deprecation: @1767225600
Sunset: Wed, 01 Jul 2027 00:00:00 GMT
Link: <https://example.com/docs/migrate-to-1.1>; rel="deprecation"
`, { lang: 'text', title: 'Ví dụ header khi version bị deprecated' }),
        p('<strong>Quy trình deprecation nên có:</strong> (1) công bố version mới kèm tài liệu chuyển đổi; (2) thêm header deprecation vào version cũ; (3) theo dõi metric xem còn client nào gọi bản cũ (bài 61); (4) liên hệ client còn lại; (5) tới ngày <em>Sunset</em> mới gỡ. Giữ số version đang hỗ trợ ở mức tối thiểu (thường 2).'),

        h('6. Phía client và test'),
        code(J`
RestClient client = RestClient.builder()
        .baseUrl("http://localhost:8080")
        .apiVersionInserter(ApiVersionInserter.useHeader("API-Version"))     // cách chèn version: khai báo một lần
        .build();

ItemV2 item = client.get().uri("/api/items/{id}", "B001")
        .apiVersion(1.1)                                                      // mỗi lời gọi chỉ truyền số version
        .retrieve()
        .body(ItemV2.class);
`),
        code(J`
// HTTP Service Client (bài 51): version nằm ngay trên interface
interface ItemClient {
    @GetExchange(url = "/api/items/{id}", version = "1.1")
    ItemV2 get(@PathVariable String id);
}
`),
        ul([
          'Thuộc tính Boot cho <code>RestClient</code> tự động: <code>spring.http.client.restclient.apiversion.insert.header=API-Version</code>.',
          'Test với <code>RestTestClient</code>/<code>WebTestClient</code>/MockMvc cần cấu hình <code>ApiVersionInserter</code> ở phía client test; với test dựng thẳng context (<code>@SpringBootTest</code>) thì phía server đã dùng cấu hình thật của ứng dụng.',
        ]),

        h('7. Chính sách đề xuất'),
        ol([
          'Mặc định <strong>chỉ thêm</strong>, không xoá/đổi nghĩa; giữ API hiện tại ở version <code>1.0</code> càng lâu càng tốt.',
          'Version <em>major</em>.<em>minor</em>: minor cho thay đổi có thể gây khác biệt nhỏ nhưng đã thông báo; major cho phá vỡ lớn.',
          'Tài liệu OpenAPI riêng cho mỗi version đang hỗ trợ.',
          'Mỗi version có test hợp đồng (contract test, bài 60) để chắc chắn không vô tình đổi hành vi.',
          'Có chính sách deprecation viết rõ (thời gian thông báo tối thiểu, kênh liên lạc).',
        ]),
      ],
      summary: [
        'Chỉ cần version mới khi thay đổi phá vỡ; thêm field/endpoint thì không.',
        'Spring 7: <code>@GetMapping(version = "1.1+")</code>; method có version cao nhất không vượt request thắng.',
        'Cấu hình bằng <code>ApiVersionConfigurer</code> (<code>useRequestHeader</code>, …) hoặc <code>spring.mvc.apiversion.*</code>.',
        'Lỗi version đều là 400 và đi qua exception handler; dùng header Deprecation/Sunset để báo trước.',
        'Client: <code>ApiVersionInserter</code> cho <code>RestClient</code>; HTTP interface có thuộc tính <code>version</code>.',
      ],
      exercises: [
        { title: 'Tiến hoá một DTO', desc: 'Phiên bản 1.0 của <code>GET /api/items/{id}</code> trả <code>author</code> là String. Phiên bản 1.1 trả <code>authors</code> là danh sách (có nhiều tác giả). Cài đặt cả hai bằng <code>version</code> và thử các request 1.0, 1.1, thiếu header, 9.9.', hint: 'Dùng <code>spring.mvc.apiversion.use.header</code>. Quan sát từng lỗi 400 và Problem Details sau khi bài 34 xử lý.' },
        { title: 'Baseline và client cũ', desc: 'Thêm method không có <code>version</code> cho client chưa gửi header, và thử đặt <code>spring.mvc.apiversion.default</code>. Mô tả khác biệt giữa hai cách.', hint: 'Bảng quy tắc chọn ở mục 2 giải thích thứ tự ưu tiên.' },
        { title: 'Chuyển sang đoạn đường dẫn', desc: 'Đổi chiến lược sang <code>/api/v{version}/items</code> bằng Java config. Liệt kê ưu nhược điểm bạn thấy khi thử bằng trình duyệt và curl.', hint: 'Tra Javadoc <code>ApiVersionConfigurer</code> cho phương thức dùng đoạn đường dẫn; đường dẫn phải khai báo biến URI cho version.' },
        { title: 'Deprecation có kế hoạch', desc: 'Viết một trang <code>DEPRECATION.md</code> mô tả chính sách và lịch ngừng hỗ trợ 1.0; thêm <code>ApiVersionDeprecationHandler</code> để version 1.0 trả header Deprecation/Sunset.', hint: 'Xác minh header trong curl: <code>curl -i -H "API-Version: 1.0" …</code>.' },
      ],
      quiz: [
        { q: 'Thay đổi nào KHÔNG cần tạo phiên bản API mới?', options: ['Xoá field <code>author</code>', 'Đổi <code>author</code> từ String sang List', 'Thêm field tuỳ chọn <code>isbn</code> vào response', 'Đổi ý nghĩa của <code>status</code>'], answer: 2, explain: 'Thêm field tuỳ chọn là thay đổi tương thích; client chuẩn bỏ qua field lạ.' },
        { q: 'Với các method <code>version="1.1"</code> và <code>version="1.2+"</code>, request version 1.3 (đã được hỗ trợ) vào method nào?', options: ['<code>"1.1"</code>', '<code>"1.2+"</code>', 'Cả hai', 'Không method nào'], answer: 1, explain: 'Baseline <code>1.2+</code> phục vụ 1.2 và các phiên bản được hỗ trợ cao hơn cho tới khi có method version cao hơn.' },
        { q: 'Header nào dùng để báo ngày ngừng hỗ trợ một phiên bản API?', options: ['<code>Retry-After</code>', '<code>Sunset</code>', '<code>Location</code>', '<code>ETag</code>'], answer: 1, explain: '<code>Sunset</code> (RFC 8594) kèm <code>Deprecation</code> báo trước cho client.' },
      ],
    },

    /* ───────────────────────── BÀI 36 ───────────────────────── */
    36: {
      time: '90 phút', level: 'Nâng cao',
      goals: [
        'Hiểu thay đổi chính khi chuyển từ Jackson 2 sang Jackson 3 trong Boot 4',
        'Dùng annotation của Jackson để tuỳ biến JSON cho record, enum, thời gian, tiền',
        'Tuỳ biến mapper tự cấu hình bằng thuộc tính và bean (JsonMapper, customizer)',
        'Mô hình hoá đa hình (sealed) trong JSON một cách an toàn; biết các lỗi thường gặp',
      ],
      blocks: [
        h('1. Jackson 3 trong Spring Boot 4'),
        p('Jackson là thư viện chuyển đổi JSON ⇄ object mà Spring MVC dùng ngầm ở bài 33. Spring Boot 4 / Spring Framework 7 <strong>chuyển mặc định sang Jackson 3</strong>; hỗ trợ Jackson 2 vẫn còn nhưng ở dạng deprecated và sẽ bị gỡ về sau.'),
        table(['Điểm', 'Jackson 2 (Boot 3)', 'Jackson 3 (Boot 4)'], [
          ['Package', '<code>com.fasterxml.jackson.databind</code>', '<code>tools.jackson.databind</code>'],
          ['Annotation (<code>@JsonProperty</code>…)', '<code>com.fasterxml.jackson.annotation</code>', '<strong>Không đổi</strong>: vẫn <code>com.fasterxml.jackson.annotation</code>'],
          ['Lớp trung tâm', '<code>ObjectMapper</code> (khả biến)', '<code>JsonMapper</code> dựng bằng builder, bất biến sau khi tạo'],
          ['Exception', '<code>IOException</code> / checked', '<code>JacksonException</code> là unchecked'],
          ['Bean thay thế mapper tự cấu hình', 'bean <code>ObjectMapper</code>', 'bean <code>JsonMapper</code> (hoặc <code>XmlMapper</code>)'],
          ['<code>@JsonComponent</code>', '—', 'đổi thành <code>@JacksonComponent</code> (<code>@JsonMixin</code> → <code>@JacksonMixin</code>)'],
          ['<code>Jackson2ObjectMapperBuilderCustomizer</code>', '—', '<code>JsonMapperBuilderCustomizer</code>'],
        ]),
        note('Jackson 3 cũng thay đổi một số <strong>giá trị mặc định</strong> (ví dụ cách ghi ngày giờ) và gộp hỗ trợ <code>java.time</code> vào thư viện chính. Khi nâng cấp dự án cũ, đọc kỹ <a href="https://spring.io/blog/2025/10/07/introducing-jackson-3-support-in-spring/" target="_blank" rel="noopener noreferrer">bài viết Jackson 3 trên spring.io</a> và dùng thuộc tính chuyển tiếp <code>spring.jackson.use-jackson2-defaults=true</code> để tạm giữ mặc định cũ.'),

        h('2. Tuỳ biến JSON bằng annotation'),
        code(J`
import com.fasterxml.jackson.annotation.*;          // gói annotation KHÔNG đổi ở Jackson 3

public record ItemResponse(
        String id,
        String title,

        @JsonProperty("writtenBy")                   // đổi tên trong JSON
        String author,

        @JsonInclude(JsonInclude.Include.NON_NULL)   // bỏ qua nếu null
        String isbn,

        @JsonFormat(shape = JsonFormat.Shape.STRING) // tiền dạng chuỗi "29.90" (bài 27)
        BigDecimal price,

        Instant createdAt,                           // ISO-8601: "2026-12-04T09:30:00Z"

        @JsonIgnore                                  // không bao giờ xuất ra
        String internalNotes) { }
`),
        table(['Annotation', 'Dùng để'], [
          ['<code>@JsonProperty("x")</code>', 'Đổi tên field, hoặc đánh dấu tham số constructor'],
          ['<code>@JsonIgnore</code> / <code>@JsonIgnoreProperties</code>', 'Bỏ field khỏi JSON'],
          ['<code>@JsonInclude</code>', 'Quy tắc bỏ qua null/rỗng'],
          ['<code>@JsonFormat</code>', 'Định dạng số, ngày giờ, enum'],
          ['<code>@JsonAlias</code>', 'Chấp nhận thêm tên khác khi <em>đọc</em> (tương thích ngược)'],
          ['<code>@JsonCreator</code>', 'Chỉ định constructor/factory để tạo object khi đọc'],
          ['<code>@JsonTypeInfo</code> / <code>@JsonSubTypes</code>', 'Đa hình (kế thừa/sealed)'],
        ]),
        p('<strong>Record</strong> được hỗ trợ tự nhiên: tên thành phần là tên field, constructor chuẩn là constructor để đọc. <strong>Enum</strong> được ghi bằng tên (<code>"OVERDUE"</code>). Chuỗi ngày/giờ ISO-8601 khớp với <code>java.time</code> (bài 16).'),
        warn('Đừng đổi tên thành phần record hay giá trị enum một cách tuỳ ý: nó <em>là</em> hợp đồng JSON của bạn. Đổi phải đi cùng versioning (bài 35) hoặc dùng <code>@JsonAlias</code> để vẫn đọc được tên cũ.'),

        h('3. Đa hình với sealed'),
        code(J`
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")        // thêm field "type" làm phân biệt
@JsonSubTypes({
        @JsonSubTypes.Type(value = Card.class,   name = "card"),
        @JsonSubTypes.Type(value = Wallet.class, name = "wallet"),
        @JsonSubTypes.Type(value = Cash.class,   name = "cash")})
public sealed interface PaymentMethod permits Card, Wallet, Cash { }

public record Card(String number) implements PaymentMethod { }
public record Wallet(String provider) implements PaymentMethod { }
public record Cash() implements PaymentMethod { }
`),
        code(J`
{ "type": "wallet", "provider": "momo" }          →  new Wallet("momo")
{ "type": "cash" }                                →  new Cash()
`, { lang: 'json' }),
        warn('<strong>An toàn:</strong> luôn liệt kê rõ các kiểu con được phép (<code>@JsonSubTypes</code>, hoặc dựa vào <code>sealed</code>). Đừng bao giờ bật "default typing" cho phép client chỉ định tên class Java bất kỳ trong JSON: đó là lỗ hổng deserialization nghiêm trọng.'),

        h('4. Tuỳ biến mapper tự cấu hình'),
        p('Boot tạo sẵn một <code>JsonMapper</code> và dùng nó cho Spring MVC. Có ba mức tuỳ biến, từ nhẹ đến nặng:'),
        h3('Mức 1: thuộc tính'),
        code(J`
spring:
  jackson:
    default-property-inclusion: non_null          # bỏ qua null toàn cục
    find-and-add-modules: true                    # Jackson 3 nạp mọi module có trong classpath; đặt false để tắt
    use-jackson2-defaults: false                  # true = giữ mặc định cũ của Jackson 2 khi đang nâng cấp
    json:
      read:                                        # trước đây là spring.jackson.read.* / parser.*
        allow-comments: false
      write:                                       # trước đây là spring.jackson.write.*
        indent-output: false
`, { lang: 'yaml' }),
        note('Ở Boot 4 nhóm <code>spring.jackson.read.*</code>, <code>spring.jackson.write.*</code> đã chuyển sang <code>spring.jackson.json.read.*</code> và <code>spring.jackson.json.write.*</code>. Danh sách khoá đầy đủ thay đổi theo từng bản Boot (4.1 có cập nhật các thuộc tính Jackson); hãy kiểm tra phụ lục "Common Application Properties" của đúng phiên bản bạn dùng. IDE và <code>spring-boot-properties-migrator</code> sẽ báo khoá đã đổi.'),
        h3('Mức 2: JsonMapperBuilderCustomizer'),
        code(J`
@Configuration
class JacksonConfig {

    @Bean
    JsonMapperBuilderCustomizer customizer() {
        return builder -> builder
                .enable(SerializationFeature.INDENT_OUTPUT)
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }
}
`),
        p('Cách này <strong>thêm</strong> tuỳ biến lên mapper do Boot dựng, giữ nguyên mọi mặc định còn lại. Đây là lựa chọn nên dùng trước.'),
        h3('Mức 3: tự cung cấp JsonMapper'),
        code(J`
@Bean
JsonMapper jsonMapper() {
    return JsonMapper.builder()
            .addModule(new MyDomainModule())
            .build();                               // Boot lùi lại: mapper tự cấu hình biến mất, mọi thứ do bạn chịu trách nhiệm
}
`),
        warn('Bean <code>ObjectMapper</code> kiểu Jackson 2 <strong>không còn thay thế</strong> được mapper của Boot 4. Muốn thay hoàn toàn, hãy định nghĩa bean <code>JsonMapper</code> (hoặc <code>XmlMapper</code>). Với serializer/deserializer riêng, gắn <code>@JacksonComponent</code> lên class để Boot tự đăng ký; xem Javadoc vì tên lớp nền cũng đã được đổi theo Jackson 3.'),
        p('Dùng mapper trong code của bạn bằng cách <strong>tiêm bean</strong> (đừng tự <code>JsonMapper.builder().build()</code> rải rác, vì sẽ lệch cấu hình với phần còn lại của ứng dụng):'),
        code(J`
@Service
class AuditService {
    private final JsonMapper mapper;
    AuditService(JsonMapper mapper) { this.mapper = mapper; }

    String snapshot(Object obj) { return mapper.writeValueAsString(obj); }     // không còn phải bắt IOException
}
`),

        h('5. Những lỗi hay gặp'),
        table(['Triệu chứng', 'Nguyên nhân thường gặp', 'Cách xử lý'], [
          ['400 <code>HttpMessageNotReadableException</code>', 'JSON sai cú pháp, sai kiểu (chuỗi vào ô số), enum không tồn tại', 'Đảm bảo xử lý ở <code>@RestControllerAdvice</code> (bài 34) với thông báo thân thiện'],
          ['Field trong record luôn <code>null</code>/<code>0</code>', 'Tên field JSON không khớp tên thành phần record', '<code>@JsonProperty</code> hoặc <code>@JsonAlias</code>'],
          ['Client gửi field lạ mà vẫn nhận 200 (hoặc ngược lại bị 400)', 'Cấu hình <code>FAIL_ON_UNKNOWN_PROPERTIES</code>', 'Chọn có chủ đích; quy ước API cho client nên khoan dung khi đọc, chặt khi ghi'],
          ['Ngày giờ ra dạng số', 'Mặc định/cấu hình ghi timestamp', 'Dùng ISO-8601; kiểm tra thuộc tính ghi ngày giờ ở phiên bản bạn dùng'],
          ['Số tiền sai ở client JavaScript', 'Số thực hoặc số lớn hơn 2^53', 'Ghi dạng chuỗi (<code>@JsonFormat(shape = STRING)</code>)'],
          ['<code>ClassNotFoundException</code> / <code>NoSuchMethodError</code> sau khi nâng cấp', 'Trộn <code>com.fasterxml.jackson.databind</code> (2) với <code>tools.jackson.databind</code> (3)', '<code>dependency:tree</code>; di chuyển import; module <code>spring-boot-jackson2</code> chỉ là cầu nối tạm'],
        ]),
        tip('Cách kiểm thử JSON tốt nhất: dùng <code>JacksonTester</code>/<code>JsonTest</code> (Boot) hoặc đơn giản là test round-trip <code>write → read → equals</code> cho từng DTO có annotation. Khi đổi tên hay đổi định dạng, test sẽ báo ngay.'),
      ],
      summary: [
        'Boot 4 mặc định dùng Jackson 3: <code>tools.jackson.*</code>, <code>JsonMapper</code>, exception unchecked; annotation vẫn ở <code>com.fasterxml.jackson.annotation</code>.',
        'Annotation tuỳ biến JSON; record và enum được hỗ trợ tự nhiên; ngày giờ ISO-8601, tiền dạng chuỗi.',
        'Tuỳ biến mapper theo ba mức: thuộc tính → <code>JsonMapperBuilderCustomizer</code> → bean <code>JsonMapper</code>.',
        'Sealed + <code>@JsonTypeInfo/@JsonSubTypes</code> cho đa hình an toàn; không bao giờ bật default typing.',
      ],
      exercises: [
        { title: 'Round-trip test', desc: 'Viết test JUnit tiêm <code>JsonMapper</code> (hoặc dựng bằng builder) kiểm tra <code>ItemResponse</code>: <code>@JsonProperty</code>, <code>@JsonInclude</code>, <code>@JsonIgnore</code>, <code>BigDecimal</code> dạng chuỗi, <code>Instant</code> ISO-8601.', hint: 'So sánh chuỗi JSON bằng AssertJ <code>isEqualTo</code> hoặc dùng JSONAssert.' },
        { title: 'Đa hình PaymentMethod', desc: 'Cài đặt <code>PaymentMethod</code> sealed như trên, tạo endpoint nhận <code>PaymentMethod</code> trong body và trả phí. Gửi kiểu lạ (<code>"type": "crypto"</code>) và quan sát lỗi; xử lý thành 400 Problem Details.', hint: 'Kiểu không có trong <code>@JsonSubTypes</code> gây <code>HttpMessageNotReadableException</code>.' },
        { title: 'Customizer', desc: 'Bật <code>INDENT_OUTPUT</code> bằng <code>JsonMapperBuilderCustomizer</code> chỉ cho profile <code>dev</code> (kết hợp <code>@Profile</code>).', hint: 'Kiểm chứng bằng cách gọi curl ở hai profile khác nhau.' },
        { title: 'Tương thích ngược', desc: 'Đổi tên field <code>author</code> thành <code>writtenBy</code> trong JSON nhưng vẫn đọc được request cũ dùng <code>author</code>. Viết test cho cả hai.', hint: '<code>@JsonProperty("writtenBy") @JsonAlias("author")</code>.' },
      ],
      quiz: [
        { q: 'Annotation <code>@JsonProperty</code> ở Jackson 3 nằm ở package nào?', options: ['<code>tools.jackson.annotation</code>', '<code>com.fasterxml.jackson.annotation</code> (không đổi)', '<code>org.springframework.jackson</code>', '<code>jakarta.json</code>'], answer: 1, explain: 'Chỉ module databind chuyển sang <code>tools.jackson</code>; annotation giữ nguyên để tương thích.' },
        { q: 'Muốn thay mapper tự cấu hình của Boot 4 bằng mapper của riêng bạn, cần định nghĩa bean kiểu?', options: ['<code>ObjectMapper</code> (Jackson 2)', '<code>JsonMapper</code>', '<code>Gson</code>', '<code>MessageConverter</code>'], answer: 1, explain: 'Boot 4 chỉ lùi lại trước bean <code>JsonMapper</code>/<code>XmlMapper</code>.' },
        { q: 'Vì sao không bao giờ bật "default typing" cho đa hình JSON?', options: ['Chạy chậm', 'Client có thể chỉ định class Java bất kỳ → lỗ hổng deserialization', 'Chỉ hỗ trợ Java 8', 'Làm file lớn'], answer: 1, explain: 'Hãy liệt kê tường minh các kiểu con được phép bằng <code>@JsonSubTypes</code> hoặc dùng sealed.' },
      ],
    },

    /* ───────────────────────── BÀI 37 ───────────────────────── */
    37: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Dùng SLF4J đúng cách; chọn mức log hợp lý; ghi log có cấu trúc',
        'Cấu hình log bằng thuộc tính; hiểu MDC để gắn requestId cho mỗi request',
        'Bật và bảo vệ Actuator; dùng health, info, metrics, loggers',
        'Viết health indicator tuỳ chỉnh; hiểu liveness/readiness',
      ],
      blocks: [
        h('1. SLF4J và Logback'),
        p('Code của bạn gọi <strong>SLF4J</strong> (giao diện chung); Spring Boot dùng <strong>Logback</strong> làm bộ ghi log mặc định. Đừng dùng <code>System.out.println</code> trong ứng dụng thật: không có mức độ, không có thời gian, không có luồng, không tắt/bật được.'),
        code(J`
@Service
class LoanService {
    private static final Logger log = LoggerFactory.getLogger(LoanService.class);

    Loan borrow(String memberId, String itemId) {
        log.debug("Borrow requested member={} item={}", memberId, itemId);   // {} thay cho nối chuỗi
        …
        log.info("Loan created id={} member={} dueOn={}", loan.id(), memberId, loan.dueOn());
        return loan;
    }

    void notifyLate(Loan loan) {
        try { notifier.send(loan); }
        catch (RuntimeException ex) {
            log.warn("Cannot send reminder for loan {}", loan.id(), ex);     // exception đặt CUỐI → in stack trace
        }
    }
}
`),
        code(J`
// SLF4J 2: API "fluent" cho log có cấu trúc (key-value)
log.atInfo()
   .addKeyValue("loanId", loan.id())
   .addKeyValue("memberId", memberId)
   .log("loan created");
`),
        table(['Mức', 'Dùng cho', 'Ví dụ'], [
          ['<code>ERROR</code>', 'Lỗi của ứng dụng cần người xử lý', 'Không lưu được dữ liệu, 5xx'],
          ['<code>WARN</code>', 'Bất thường nhưng ứng dụng vẫn chạy', 'Retry lần 2, cấu hình lạ, 4xx đáng chú ý'],
          ['<code>INFO</code>', 'Sự kiện nghiệp vụ/vòng đời quan trọng', 'Khởi động xong, đã tạo khoản mượn'],
          ['<code>DEBUG</code>', 'Chẩn đoán cho lập trình viên', 'Tham số vào, nhánh được chọn'],
          ['<code>TRACE</code>', 'Chi tiết rất sâu', 'Hiếm khi dùng'],
        ]),
        warn('<strong>Không bao giờ log</strong> mật khẩu, token, số thẻ, thông tin cá nhân nhạy cảm. Log thường được gửi tới hệ thống tập trung nhiều người xem được. Đừng log toàn bộ request/response body mặc định. Cũng đừng log trong vòng lặp nóng ở mức INFO.'),
        tip('Dùng <code>{}</code> thay vì nối chuỗi: nếu mức log tắt, chuỗi không bao giờ được dựng. Với tham số tính toán đắt, bọc trong <code>if (log.isDebugEnabled())</code> hoặc dùng fluent API với supplier.'),

        h('2. Cấu hình log'),
        code(J`
logging:
  level:
    root: INFO
    com.example.library: DEBUG                 # package của bạn
    org.springframework.web: INFO
    org.hibernate.SQL: DEBUG                   # sau này: xem câu SQL
  file:
    name: logs/library.log                     # ghi thêm ra file (xoay vòng tự động)
  pattern:
    level: "%5p [%X{requestId:-}]"             # chèn requestId từ MDC vào mọi dòng log
`, { lang: 'yaml' }),
        code(J`
logging:
  structured:
    format:
      console: ecs                              # log JSON có cấu trúc (ecs, logstash, gelf) — dễ cho hệ thống thu thập
`, { lang: 'yaml', title: 'Structured logging' }),
        note('Trong container, hãy <strong>log ra stdout</strong> (mặc định) và để nền tảng (Docker, Kubernetes, Loki, ELK) thu thập: đây là một nguyên tắc 12-factor. Log dạng JSON có cấu trúc giúp tìm kiếm theo <code>requestId</code>, <code>memberId</code>… thay vì grep chuỗi. Boot 4 có thêm thuộc tính <code>logging.console.enabled</code> để tắt console khi cần chỉ ghi file.'),

        h('3. MDC — gắn ngữ cảnh cho từng request'),
        p('Khi 200 request chạy đồng thời, các dòng log xen kẽ nhau và bạn không biết dòng nào thuộc request nào. <strong>MDC</strong> (Mapped Diagnostic Context) gắn các cặp key-value vào luồng hiện tại; mẫu log tự chèn chúng vào mỗi dòng.'),
        code(J`
@Component
class RequestIdFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String id = Optional.ofNullable(request.getHeader("X-Request-Id"))
                            .filter(s -> !s.isBlank())
                            .orElseGet(() -> UUID.randomUUID().toString());
        MDC.put("requestId", id);
        response.setHeader("X-Request-Id", id);          // trả lại để client/đội hỗ trợ tra log
        try {
            chain.doFilter(request, response);
        } finally {
            MDC.remove("requestId");                       // luồng sẽ được tái sử dụng!
        }
    }
}
`, { title: 'RequestIdFilter.java' }),
        warn('MDC dựa trên <code>ThreadLocal</code> (bài 20): <strong>luôn dọn trong <code>finally</code></strong>, và nó không tự chảy sang luồng khác (<code>@Async</code>, <code>CompletableFuture</code>). Khi chuyển việc sang luồng khác cần sao chép MDC. Spring cung cấp <code>TaskDecorator</code> cho việc này. Phần quan sát phân tán (<code>traceId</code>, <code>spanId</code> tự động) ở bài 61 sẽ làm hộ phần lớn việc này.'),

        h('4. Actuator'),
        p('Actuator thêm các endpoint để <strong>quan sát và vận hành</strong> ứng dụng đang chạy. Thêm <code>spring-boot-starter-actuator</code>.'),
        table(['Endpoint', 'Cho biết'], [
          ['<code>/actuator/health</code>', 'Ứng dụng khoẻ không (kèm DB, ổ đĩa…)'],
          ['<code>/actuator/info</code>', 'Thông tin build, git, tuỳ chỉnh'],
          ['<code>/actuator/metrics</code>', 'Số liệu (JVM, HTTP, pool…) qua Micrometer (bài 61)'],
          ['<code>/actuator/loggers</code>', 'Xem và <strong>đổi mức log lúc đang chạy</strong>'],
          ['<code>/actuator/env</code>, <code>/configprops</code>', 'Cấu hình thực tế (giá trị nhạy cảm được che)'],
          ['<code>/actuator/beans</code>, <code>/conditions</code>, <code>/mappings</code>', 'Bean, điều kiện auto-config, các route'],
          ['<code>/actuator/threaddump</code>, <code>/heapdump</code>', 'Chẩn đoán JVM (bài 63) — rất nhạy cảm'],
        ]),
        code(J`
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,loggers        # CHỈ mở những gì cần; mặc định chỉ có health
  endpoint:
    health:
      show-details: when-authorized                # chi tiết chỉ cho người đã xác thực
  info:
    env:
      enabled: true
  server:
    port: 9091                                     # tuỳ chọn: cổng quản trị riêng, không công khai ra Internet

info:
  app:
    name: library
    version: 1.0.0
`, { lang: 'yaml' }),
        code(J`
# Đổi mức log đang chạy, không cần khởi động lại
curl -X POST http://localhost:8080/actuator/loggers/com.example.library \
     -H "Content-Type: application/json" -d '{"configuredLevel":"DEBUG"}'
`, { lang: 'bash' }),
        warn('<strong>Bảo mật:</strong> Actuator lộ rất nhiều thông tin (<code>env</code>, <code>heapdump</code> có thể chứa bí mật). Chỉ mở endpoint cần thiết, đặt sau xác thực (Spring Security, bài 47), hoặc dùng cổng quản trị riêng chỉ nội bộ. Không bao giờ công khai <code>heapdump</code>, <code>env</code> ra Internet.'),

        h('5. Health, liveness và readiness'),
        p('Ở Boot 4, các probe <strong>liveness</strong> và <strong>readiness</strong> được bật mặc định và hiển thị qua health. Chúng trả lời hai câu hỏi khác nhau cho nền tảng như Kubernetes (bài 67):'),
        table(['Probe', 'Câu hỏi', 'Nếu thất bại'], [
          ['<code>/actuator/health/liveness</code>', 'Tiến trình còn "sống" hay đã kẹt không cứu được?', 'Nền tảng <strong>khởi động lại</strong> container'],
          ['<code>/actuator/health/readiness</code>', 'Đã sẵn sàng nhận request chưa (đã kết nối DB, nạp cache…)?', 'Nền tảng <strong>ngừng chuyển</strong> lưu lượng vào đó'],
        ]),
        code(J`
@Component
class StorageHealthIndicator implements HealthIndicator {

    @Override
    public Health health() {
        long free = new File(".").getFreeSpace();
        if (free < 100L * 1024 * 1024) {
            return Health.down().withDetail("freeBytes", free).build();
        }
        return Health.up().withDetail("freeBytes", free).build();
    }
}
`, { title: 'Health indicator tuỳ chỉnh' }),
        note('Ở Boot 4 phần health nằm trong module riêng và một số package/lớp của Actuator đã được đổi vị trí, nên dòng <code>import</code> của <code>HealthIndicator</code>/<code>Health</code> có thể khác với tài liệu Boot 3. Hãy để IDE gợi ý import. Đừng đặt kiểm tra quá chậm hoặc phụ thuộc dịch vụ ngoài vào <em>liveness</em>: một dịch vụ ngoài chậm không nên khiến cả ứng dụng bị khởi động lại.'),
      ],
      summary: [
        'Dùng SLF4J với <code>{}</code>; exception đặt cuối; đúng mức ERROR/WARN/INFO/DEBUG; không log bí mật.',
        'Cấu hình mức log bằng <code>logging.level.*</code>; log ra stdout; có thể bật log JSON có cấu trúc.',
        'MDC gắn <code>requestId</code> cho mỗi dòng log; luôn dọn trong <code>finally</code>.',
        'Actuator: chỉ mở endpoint cần, bảo vệ nó; đổi mức log lúc chạy; liveness ≠ readiness.',
      ],
      exercises: [
        { title: 'Filter requestId', desc: 'Cài <code>RequestIdFilter</code> và mẫu log có <code>%X{requestId}</code>. Gọi API vài lần (cả có và không có header <code>X-Request-Id</code>) và kiểm tra mỗi dòng log của cùng request có cùng mã.', hint: 'Dùng <code>logging.pattern.level</code>; nhớ bean <code>@Component</code> được tự đăng ký như filter.' },
        { title: 'Actuator an toàn', desc: 'Chỉ mở <code>health,info,metrics,loggers</code>, bật <code>/actuator/info</code> với thông tin build, đổi mức log của package <code>com.example.library</code> lúc chạy bằng curl và xác nhận hiệu lực.', hint: 'Thêm <code>spring-boot-maven-plugin</code> với <code>build-info</code> goal để có thông tin build.' },
        { title: 'Health indicator', desc: 'Viết <code>HealthIndicator</code> kiểm tra dung lượng ổ đĩa. Thử giả lập trạng thái DOWN (ngưỡng rất cao) và xem phản hồi của <code>/actuator/health</code> (HTTP 503).', hint: 'Đặt <code>management.endpoint.health.show-details=always</code> chỉ khi học trên máy cá nhân.' },
        { title: 'Dòng log tốt', desc: 'Rà một đoạn service của bạn: tìm các dòng log thiếu ngữ cảnh, log sai mức, log thông tin nhạy cảm hoặc nuốt stack trace. Viết lại chúng.', hint: 'Một lỗi phải được log đúng một lần (đừng log rồi lại ném, rồi tầng trên log lần nữa).' },
      ],
      quiz: [
        { q: 'Cách ghi log exception đúng để in được stack trace?', options: ['<code>log.error("Lỗi: " + ex.getMessage())</code>', '<code>log.error("Lỗi khi gửi mail {}", id, ex)</code> (exception là tham số cuối)', '<code>System.out.println(ex)</code>', '<code>log.debug(ex.toString())</code>'], answer: 1, explain: 'Với SLF4J, exception ở tham số cuối được in cùng stack trace.' },
        { q: 'Vì sao phải <code>MDC.remove</code> trong <code>finally</code>?', options: ['Để tiết kiệm RAM', 'Luồng được tái sử dụng; không dọn sẽ làm dữ liệu của request này lọt sang request khác', 'MDC tự xoá nên không cần', 'Để tránh exception'], answer: 1, explain: 'MDC gắn với luồng (ThreadLocal); thread pool tái dùng luồng.' },
        { q: 'Probe <em>readiness</em> thất bại thì nền tảng làm gì?', options: ['Khởi động lại container', 'Ngừng chuyển lưu lượng vào instance đó nhưng không giết nó', 'Xoá ứng dụng', 'Không làm gì'], answer: 1, explain: 'Readiness quyết định có nhận lưu lượng hay không; liveness mới quyết định khởi động lại.' },
        { q: 'Endpoint Actuator nào cực kỳ nhạy cảm, không bao giờ công khai?', options: ['<code>/actuator/health</code>', '<code>/actuator/heapdump</code>', '<code>/actuator/info</code> với tên ứng dụng', '<code>/actuator/loggers</code> (chỉ xem)'], answer: 1, explain: 'Heap dump chứa toàn bộ bộ nhớ, có thể gồm bí mật và dữ liệu người dùng.' },
      ],
    },

    /* ───────────────────────── BÀI 38 ───────────────────────── */
    38: {
      time: '70 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vấn đề null và cách JSpecify đưa nullability vào hệ thống kiểu của Java',
        'Dùng @NullMarked và @Nullable (kể cả type-use cho generic, mảng)',
        'Biết vì sao Spring Framework 7 / Boot 4 dùng JSpecify và hệ quả khi nâng cấp',
        'Áp dụng null-safety vào code của bạn và kiểm tra bằng công cụ',
      ],
      blocks: [
        h('1. Vấn đề: "triệu đô la sai lầm"'),
        p('<code>NullPointerException</code> là lỗi phổ biến nhất của Java: kiểu <code>String</code> trong chữ ký method không cho biết giá trị có thể <code>null</code> hay không. Người gọi phải đoán, hoặc đọc tài liệu, hoặc rơi vào NPE lúc chạy.'),
        code(J`
String findNickname(String memberId)         // trả về null khi chưa đặt biệt danh? Hay ném exception? Không ai biết.
void rename(String id, String newName)       // newName có được null không?
`),
        p('Có ba cách tiếp cận bổ sung nhau: <strong>(1)</strong> dùng <code>Optional</code> cho kiểu trả về (bài 15), <strong>(2)</strong> kiểm tra sớm bằng <code>Objects.requireNonNull</code>, và <strong>(3) khai báo nullability trong chữ ký</strong> để công cụ kiểm tra lúc biên dịch. Bài này là về cách thứ ba.'),

        h('2. JSpecify'),
        p('Trước đây mỗi thư viện có annotation <code>@Nullable</code> riêng (Spring, Jakarta, JetBrains, Checker Framework…) với ngữ nghĩa mơ hồ và không thống nhất. <strong><a href="https://jspecify.dev" target="_blank" rel="noopener noreferrer">JSpecify</a></strong> là chuẩn chung do nhiều hãng cùng xây dựng, định nghĩa chính xác ý nghĩa của nullability. Spring Framework 7 và Spring Boot 4 đã <strong>chú thích toàn bộ API</strong> bằng JSpecify.'),
        code(J`
<dependency>
  <groupId>org.jspecify</groupId>
  <artifactId>jspecify</artifactId>
  <version>1.0.0</version>
</dependency>
`, { lang: 'xml' }),
        h3('@NullMarked: mặc định là KHÔNG null'),
        code(J`
// package-info.java — áp dụng cho cả package
@NullMarked
package com.example.library.item;

import org.jspecify.annotations.NullMarked;
`, { title: 'src/main/java/com/example/library/item/package-info.java' }),
        p('Trong phạm vi <code>@NullMarked</code> (package, module hoặc class), <strong>mọi kiểu đều mặc định là không null</strong>, trừ khi đánh dấu <code>@Nullable</code>. Điều này đảo ngược mặc định ngầm của Java ("ai cũng có thể null").'),
        code(J`
@NullMarked
class MemberService {

    // id và kết quả KHÔNG BAO GIỜ null (mặc định trong @NullMarked)
    Member get(String id) { … }

    // kết quả CÓ THỂ null → người gọi bắt buộc kiểm tra
    @Nullable String findNickname(String memberId) { … }

    // tham số CÓ THỂ null
    void updateNote(String memberId, @Nullable String note) { … }
}
`),
        code(J`
public record Item(String id, String title, @Nullable String isbn) { }      // isbn tuỳ chọn

// @Nullable là type-use annotation: đặt ngay trước kiểu mà nó áp dụng
List<@Nullable String> maybeNames;          // list KHÔNG null, chứa phần tử có thể null
@Nullable List<String> maybeList;           // list có thể null, phần tử không null
@Nullable String[] a;                        // mảng KHÔNG null, phần tử có thể null
String @Nullable [] b;                       // mảng CÓ THỂ null, phần tử không null
Map<String, @Nullable Integer> m;
`),
        warn('Với kiểu lồng nhau, vị trí của <code>@Nullable</code> quyết định ý nghĩa: <code>List&lt;@Nullable String&gt;</code> khác <code>@Nullable List&lt;String&gt;</code>. Với mảng, <code>@Nullable String[]</code> là mảng các phần tử nullable, còn <code>String @Nullable []</code> mới là bản thân mảng nullable.'),

        h('3. Công cụ kiểm tra'),
        p('Annotation chỉ là siêu dữ liệu; cần công cụ để <strong>thực thi</strong>:'),
        table(['Công cụ', 'Vai trò'], [
          ['<strong>IDE</strong> (IntelliJ IDEA, Eclipse)', 'Cảnh báo ngay khi gõ code; nhận biết JSpecify'],
          ['<strong>NullAway</strong> (plugin cho Error Prone)', 'Chạy lúc biên dịch, làm hỏng build khi có thể gây NPE; có chế độ chỉ kiểm tra code <code>@NullMarked</code> (<code>OnlyNullMarked</code>)'],
          ['<strong>Kotlin</strong>', 'Hiểu JSpecify như nullability thật của kiểu: <code>String</code> vs <code>String?</code>'],
        ]),
        note('Cấu hình Error Prone + NullAway cho Maven cần các cờ trình biên dịch riêng; hãy làm theo README mới nhất của NullAway thay vì sao chép từ bài viết cũ. Cách triển khai thực tế: bật cho package mới trước, dần dần mở rộng.'),

        h('4. Tác động khi nâng lên Spring 7 / Boot 4'),
        ul([
          'API của Spring giờ có nullability rõ ràng: ví dụ method nào trả về có thể null được ghi <code>@Nullable</code>. Nếu dự án bạn dùng checker hoặc <strong>Kotlin</strong>, bạn có thể gặp <em>lỗi biên dịch mới</em> ở những chỗ trước đây vô tình bỏ qua; đó là phát hiện lỗi thật, không phải hồi quy.',
          '<code>org.springframework.lang.Nullable</code> và các annotation null-safety cũ của Spring đã bị thay thế bằng <code>org.jspecify.annotations.Nullable</code>. Đổi import là bước di chuyển đầu tiên (xem mục "Migrating from Spring null-safety annotations" trong tài liệu Spring Framework).',
          'Các lớp trong module Boot cũng được chú thích: ví dụ <code>SanitizableData.getKey()</code> được ghi rõ là không bao giờ trả null.',
        ]),

        h('5. Thực hành tốt'),
        ol([
          '<strong>Đặt <code>@NullMarked</code> cho toàn bộ package mới</strong> (hoặc cả module). Điều này làm "không null" thành mặc định, và <code>@Nullable</code> chỉ xuất hiện ở nơi null thực sự có ý nghĩa.',
          '<strong>Ưu tiên không null.</strong> Mỗi <code>@Nullable</code> là một gánh nặng cho người gọi. Cố gắng thiết kế để giá trị luôn có (giá trị mặc định, collection rỗng thay vì null).',
          '<strong>Kiểu trả về "có thể không có":</strong> dùng <code>Optional&lt;T&gt;</code> hoặc <code>@Nullable T</code> — chọn một quy ước cho dự án và áp dụng nhất quán (Spring thường dùng <code>@Nullable</code> cho API thấp tầng, <code>Optional</code> cho API hướng người dùng như Spring Data).',
          '<strong>Kiểm tra tại biên:</strong> dữ liệu từ bên ngoài (JSON, DB, API) có thể null bất chấp annotation. Validate (bài 33) và <code>Objects.requireNonNull</code> ở nơi dữ liệu đi vào.',
          '<strong>Collection:</strong> trả danh sách rỗng, không trả null. Đừng dùng <code>@Nullable</code> với <code>List</code> nếu "rỗng" diễn đạt được ý.',
          'Kết hợp với <code>record</code> (bất biến, bài 9): component không null là mặc định hợp lý.',
        ]),
        code(J`
// Trước: người gọi phải đoán
String name = repo.findNameById(id);              // null?
int length = name.length();                        // NPE nếu null

// Sau: hợp đồng rõ, công cụ cảnh báo khi quên kiểm tra
@Nullable String name = repo.findNameById(id);
int length = name != null ? name.length() : 0;     // OK; bỏ kiểm tra này → công cụ báo lỗi
`),
      ],
      summary: [
        'JSpecify: chuẩn chung cho nullability; Spring 7/Boot 4 đã chú thích toàn bộ API.',
        '<code>@NullMarked</code> làm "không null" thành mặc định; <code>@Nullable</code> đánh dấu ngoại lệ.',
        '<code>@Nullable</code> là type-use: <code>List&lt;@Nullable String&gt;</code> ≠ <code>@Nullable List&lt;String&gt;</code>.',
        'Cần công cụ (IDE, NullAway) để thực thi; nâng cấp lên Boot 4 có thể làm lộ lỗi nullability thật.',
      ],
      exercises: [
        { title: 'NullMark cho dự án', desc: 'Thêm <code>package-info.java</code> với <code>@NullMarked</code> cho các package của Library. Đánh dấu <code>@Nullable</code> cho những chỗ null có ý nghĩa (ví dụ <code>Item.isbn</code>, <code>Loan.returnedOn</code>) và quan sát cảnh báo của IDE.', hint: 'Bật inspection nullability cho JSpecify trong IntelliJ.' },
        { title: 'Phân biệt vị trí', desc: 'Với bốn khai báo: <code>List&lt;@Nullable String&gt;</code>, <code>@Nullable List&lt;String&gt;</code>, <code>@Nullable String[]</code>, <code>String @Nullable []</code>, viết giải thích bằng lời và một đoạn code hợp lệ/không hợp lệ cho mỗi cái.', hint: 'Đặt câu hỏi: cái gì được phép null — bản thân vật chứa hay phần tử bên trong?' },
        { title: 'Chuyển annotation cũ', desc: 'Giả sử một đoạn code dùng <code>org.springframework.lang.Nullable</code>. Chuyển nó sang JSpecify và giải thích khác biệt về cách đặt annotation (type-use).', hint: 'Annotation type-use đặt sát kiểu: <code>@Nullable String name</code> vẫn đúng, nhưng với kiểu có tên đủ điều kiện sẽ khác (<code>java.lang.@Nullable String</code>).' },
        { title: 'Thiết kế không null', desc: 'Chọn 3 method trong Library hiện trả về <code>null</code>. Với mỗi cái, quyết định giữa: <code>Optional</code>, collection rỗng, <code>@Nullable</code>, hoặc ném exception nghiệp vụ; viết lý do.', hint: 'Câu hỏi: "không có kết quả" là bình thường hay là lỗi?' },
      ],
      quiz: [
        { q: 'Trong một package được đánh dấu <code>@NullMarked</code>, kiểu <code>String</code> không có annotation nghĩa là gì?', options: ['Có thể null', 'Không bao giờ null', 'Tuỳ thuộc IDE', 'Không xác định'], answer: 1, explain: '<code>@NullMarked</code> đảo mặc định: không null, trừ khi ghi <code>@Nullable</code>.' },
        { q: '<code>@Nullable String[] a</code> nghĩa là gì theo JSpecify?', options: ['Bản thân mảng có thể null', 'Mảng không null nhưng phần tử có thể null', 'Cả hai đều có thể null', 'Không hợp lệ'], answer: 1, explain: 'Annotation type-use gắn vào kiểu phần tử; muốn mảng nullable viết <code>String @Nullable []</code>.' },
        { q: 'Vì sao nâng lên Spring Boot 4 có thể gây lỗi biên dịch mới liên quan null?', options: ['Spring đổi cú pháp Java', 'API Spring giờ khai báo nullability bằng JSpecify, và công cụ/Kotlin phát hiện chỗ bạn bỏ qua khả năng null', 'Java 25 cấm null', 'Maven báo lỗi'], answer: 1, explain: 'Thông tin nullability chính xác hơn làm lộ những chỗ xử lý null thiếu sót.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 4 ─────────────────────── */
    p4: {
      time: '12–16 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Chuyển dự án Thư viện sang Spring Boot 4: REST API đầy đủ, có cấu hình, lỗi chuẩn, versioning, quan sát',
        'Áp dụng IoC/DI, cấu hình an toàn kiểu, validation, ProblemDetail, API versioning, Jackson 3, logging/Actuator, JSpecify',
        'Giữ phần lưu trữ sau interface để giai đoạn 5 thay bằng JPA mà không đổi phần còn lại',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Xây dựng <strong>Library API</strong> bằng Spring Boot 4 theo thiết kế REST bạn đã viết ở bài 27 và dự án Giai đoạn 3. Dữ liệu tạm thời ở <strong>bộ nhớ</strong> (in-memory) sau interface repository; ở giai đoạn 5 bạn sẽ thay bằng PostgreSQL qua Spring Data JPA.'),

        h('2. Yêu cầu'),
        h3('A. Dự án và cấu trúc'),
        ul([
          'Tạo bằng Initializr: Maven, Java 25, Spring Boot 4.x (nhắm tới 4.2.x), dependency <code>spring-boot-starter-webmvc</code>, <code>validation</code>, <code>actuator</code>, <code>devtools</code>, test starter tương ứng.',
          'Tổ chức <strong>theo tính năng</strong>: <code>item</code>, <code>member</code>, <code>loan</code>, <code>report</code>, <code>common</code> (exception, cấu hình, filter). Mỗi tính năng gồm controller, service, repository (interface + cài đặt in-memory), DTO (record).',
          'Toàn bộ dùng <strong>constructor injection</strong>; không có <code>@Autowired</code> trên field; không có <code>static</code> khả biến.',
          'Tiêm <code>Clock</code> (bean) vào mọi chỗ cần thời gian.',
        ]),
        h3('B. API (theo bài 27)'),
        code(J`
GET    /api/items?query=&page=0&size=20          200 + PageResponse
GET    /api/items/{id}                            200 | 404            ← ở version 1.0: "author": String; 1.1+: "authors": [String]
POST   /api/items                                 201 + Location | 400
POST   /api/members                               201 + Location | 400 | 409 (email trùng)
POST   /api/loans                                 201 | 404 | 409 (đang bị mượn) | 422 (vượt giới hạn)
POST   /api/loans/{id}/return                     200 (kèm tiền phạt) | 404 | 409 (đã trả)
GET    /api/reports/overdue                       200
`, { lang: 'text' }),
        ul([
          'DTO là <code>record</code> với Jakarta Validation (<code>@NotBlank</code>, <code>@Email</code>, <code>@Size</code>, <code>@Min/@Max</code>…); controller mỏng.',
          '<strong>API versioning</strong> bằng header <code>API-Version</code> (thuộc tính <code>spring.mvc.apiversion.*</code> hoặc <code>ApiVersionConfigurer</code>) cho <code>GET /api/items/{id}</code> với hai phiên bản như trên; có version mặc định để client chưa gửi header vẫn chạy.',
          'Thêm header <code>Deprecation</code>/<code>Sunset</code> cho phiên bản 1.0 (tuỳ chọn nhưng khuyến khích).',
        ]),
        h3('C. Lỗi, cấu hình, quan sát'),
        ul([
          '<code>@RestControllerAdvice</code> kế thừa <code>ResponseEntityExceptionHandler</code>: mọi lỗi đều là <code>application/problem+json</code>, kể cả validation (có danh sách <code>errors</code>), thiếu/không hợp lệ version, và lỗi 500 với <code>errorId</code> (không lộ stack trace).',
          '<code>LibraryProperties</code> (record + <code>@ConfigurationProperties</code> + <code>@Validated</code>) cho: số mục mượn tối đa, thời hạn mượn mặc định (<code>Duration</code>), tiền phạt mỗi ngày, bật/tắt nhắc hạn. Giá trị sai thì ứng dụng không khởi động.',
          'Profile <code>dev</code> (log DEBUG, Actuator mở rộng) và <code>prod</code> (log INFO, Actuator tối thiểu). Không có bí mật trong repo.',
          '<code>RequestIdFilter</code> gắn <code>requestId</code> vào MDC và header <code>X-Request-Id</code>; mẫu log hiển thị nó.',
          'Actuator: mở <code>health,info,metrics,loggers</code>; một <code>HealthIndicator</code> tuỳ chỉnh (ví dụ số khoản mượn quá hạn vượt ngưỡng cảnh báo); <code>info</code> có tên và phiên bản.',
        ]),
        h3('D. Chất lượng mã'),
        ul([
          '<code>package-info.java</code> với <code>@NullMarked</code> cho mọi package; <code>@Nullable</code> ở những nơi null có ý nghĩa.',
          'Một <code>@Configuration</code> riêng tuỳ biến Jackson bằng <code>JsonMapperBuilderCustomizer</code> (ví dụ bỏ null trong response), và test round-trip JSON cho ít nhất 2 DTO.',
          'Test: unit test cho service (Mockito/fake, <code>Clock.fixed</code>), và test web cho controller (<code>@WebMvcTest</code>/<code>MockMvc</code> hoặc <code>RestTestClient</code>, bài 59 sẽ đào sâu) kiểm tra status code, Problem Details và versioning.',
          'Thay <code>@MockBean</code> cũ bằng <code>@MockitoBean</code> nếu bạn tìm thấy ví dụ cũ: Boot 4 đã gỡ <code>@MockBean</code>/<code>@SpyBean</code>.',
        ]),

        h('3. Cấu trúc đề xuất'),
        code(J`
library/
├── pom.xml
├── src/main/java/com/example/library/
│   ├── LibraryApplication.java            @SpringBootApplication @ConfigurationPropertiesScan
│   ├── common/
│   │   ├── LibraryProperties.java
│   │   ├── ApiExceptionHandler.java
│   │   ├── RequestIdFilter.java
│   │   ├── WebConfig.java                 versioning (nếu dùng Java config)
│   │   ├── JacksonConfig.java
│   │   └── package-info.java              @NullMarked
│   ├── item/   (Item, ItemController, ItemService, ItemRepository, InMemoryItemRepository, DTO…)
│   ├── member/
│   ├── loan/
│   └── report/
├── src/main/resources/
│   ├── application.yml
│   └── application-dev.yml, application-prod.yml
├── src/test/java/…
└── requests.http                          các lời gọi thử
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Dựng dự án; <code>item</code> với CRUD + validation + phân tầng; <code>LibraryProperties</code>', '3 giờ'],
          ['2', '<code>member</code>, <code>loan</code>: quy tắc nghiệp vụ, exception, <code>ApiExceptionHandler</code> (Problem Details)', '3 giờ'],
          ['3', 'API versioning cho <code>GET /api/items/{id}</code>; deprecation header; Jackson customizer', '2 giờ'],
          ['4', 'Logging + <code>RequestIdFilter</code>; Actuator + health indicator; profile dev/prod', '2 giờ'],
          ['5', '<code>@NullMarked</code>; test (service + web); <code>requests.http</code>; README', '3 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          '<code>./mvnw clean verify</code> xanh; <code>./mvnw spring-boot:run</code> chạy được và mọi ví dụ trong <code>requests.http</code> cho kết quả đúng.',
          'Mọi lỗi có thể xảy ra (404, 409, 422, 400 validation, 400 version, 500) đều trả <code>application/problem+json</code> đúng cấu trúc, không lộ stack trace.',
          'Đặt <code>library.loan.max-items: 0</code> → ứng dụng thất bại ngay khi khởi động với thông báo rõ ràng.',
          'Hai phiên bản của <code>GET /api/items/{id}</code> cho kết quả khác nhau theo header; thiếu header dùng version mặc định; version lạ → 400.',
          'Mọi dòng log của một request cùng mang một <code>requestId</code>; header <code>X-Request-Id</code> được trả lại.',
          '<code>/actuator/health</code> hiện đúng; health tuỳ chỉnh chuyển DOWN khi vi phạm ngưỡng; không mở endpoint thừa.',
          'Không có field injection, không có logic nghiệp vụ trong controller, không trả model nội bộ ra ngoài.',
        ]),
        h3('Mở rộng'),
        ul([
          'Sinh tài liệu OpenAPI bằng một thư viện tương thích Boot 4 và kiểm tra hai phiên bản API.',
          '<code>ApplicationEvent</code> <code>LoanCreated</code> + <code>@EventListener</code> ghi nhật ký kiểm toán (audit).',
          'Bật <code>spring.threads.virtual.enabled=true</code> và so sánh hành vi dưới tải bằng một công cụ đơn giản như <code>hey</code>/<code>wrk</code> (bài 58).',
          'Tự viết một auto-configuration/starter nhỏ (như bài 31) cho phần <code>RequestIdFilter</code> để tái sử dụng giữa các dịch vụ.',
        ]),
      ],
      summary: [
        'Bạn đã có một REST API Spring Boot 4 hoàn chỉnh về cấu trúc, cấu hình, lỗi, versioning và quan sát.',
        'Dữ liệu vẫn trong bộ nhớ; <strong>giai đoạn 5</strong> sẽ thay bằng PostgreSQL qua Spring Data JPA mà không đổi controller/service.',
        'Giữ lại dự án này: các giai đoạn bảo mật, kiểm thử, triển khai đều xây tiếp trên nó.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
