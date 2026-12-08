(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 27 ───────────────────────── */
    27: {
      time: '100 phút', level: 'Trung cấp',
      goals: [
        'Đọc được một request/response HTTP thô; hiểu method, status code, header quan trọng',
        'Phân biệt safe/idempotent và chọn đúng method cho từng thao tác',
        'Thiết kế API REST nhất quán: đặt tên tài nguyên, phân trang, lọc, sắp xếp, lỗi',
        'Dùng JSON đúng cách (kiểu dữ liệu, ngày giờ, tiền); đọc/ghi JSON bằng Jackson',
        'Gọi và dựng thử API bằng curl, HttpClient và HttpServer của JDK',
      ],
      blocks: [
        h('1. HTTP — giao thức dạng văn bản yêu cầu/phản hồi'),
        p('HTTP là nền tảng của mọi API web: client gửi <strong>request</strong>, server trả <strong>response</strong>. Cả hai gồm dòng đầu, các header, một dòng trống rồi body (tuỳ chọn).'),
        code(J`
GET /api/books?query=clean&page=0&size=20 HTTP/1.1
Host: library.example.com
Accept: application/json
Authorization: Bearer eyJhbGciOi...
`, { lang: 'text', title: 'Request' }),
        code(J`
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: max-age=60
ETag: "v3"

{ "items": [ { "id": "B001", "title": "Clean Code" } ], "page": 0, "total": 1 }
`, { lang: 'text', title: 'Response' }),
        note('HTTP là <strong>phi trạng thái</strong> (stateless): mỗi request tự chứa mọi thông tin cần thiết (thường kèm token xác thực); server không "nhớ" request trước. Nhờ vậy dễ nhân bản server để mở rộng.'),

        h('2. Method: chọn đúng nghĩa'),
        table(['Method', 'Ý nghĩa', 'Safe?', 'Idempotent?', 'Body request'], [
          ['<code>GET</code>', 'Đọc tài nguyên', '✓', '✓', 'Không'],
          ['<code>POST</code>', 'Tạo mới / thực hiện hành động', '✗', '✗', 'Có'],
          ['<code>PUT</code>', 'Thay <em>toàn bộ</em> tài nguyên (hoặc tạo tại URL chỉ định)', '✗', '✓', 'Có'],
          ['<code>PATCH</code>', 'Sửa <em>một phần</em>', '✗', 'Tuỳ thiết kế', 'Có'],
          ['<code>DELETE</code>', 'Xoá', '✗', '✓', 'Thường không'],
          ['<code>HEAD</code>', 'Như GET nhưng chỉ trả header', '✓', '✓', 'Không'],
          ['<code>OPTIONS</code>', 'Hỏi server hỗ trợ gì (CORS preflight)', '✓', '✓', 'Không'],
        ]),
        ul([
          '<strong>Safe</strong>: không làm thay đổi trạng thái server. Trình duyệt, crawler, cache có thể gọi tuỳ ý.',
          '<strong>Idempotent</strong>: gọi 1 lần hay 10 lần có cùng kết quả cuối cùng. Rất quan trọng khi mạng lỗi và client <em>thử lại</em>: <code>DELETE /books/7</code> lặp lại vẫn an toàn, <code>POST /payments</code> lặp lại có thể trừ tiền hai lần.',
          'Với <code>POST</code> cần chống trùng (thanh toán, đặt hàng), cho client gửi header <code>Idempotency-Key: &lt;uuid&gt;</code> và server nhớ kết quả của khoá đó.',
        ]),

        h('3. Status code'),
        table(['Nhóm', 'Code', 'Dùng khi'], [
          ['2xx Thành công', '<code>200 OK</code>', 'Thành công, có body'],
          ['', '<code>201 Created</code>', 'Tạo mới xong; kèm header <code>Location: /books/42</code>'],
          ['', '<code>202 Accepted</code>', 'Đã nhận, xử lý bất đồng bộ'],
          ['', '<code>204 No Content</code>', 'Thành công, không có body (DELETE, PUT)'],
          ['3xx Chuyển hướng', '<code>301/308</code>, <code>302/307</code>', 'Chuyển vĩnh viễn / tạm thời'],
          ['', '<code>304 Not Modified</code>', 'Bản cache của client còn dùng được (kèm ETag)'],
          ['4xx Lỗi do client', '<code>400 Bad Request</code>', 'Request sai cú pháp / không hợp lệ'],
          ['', '<code>401 Unauthorized</code>', 'Chưa xác thực (chưa đăng nhập / token sai)'],
          ['', '<code>403 Forbidden</code>', 'Đã xác thực nhưng không đủ quyền'],
          ['', '<code>404 Not Found</code>', 'Không có tài nguyên'],
          ['', '<code>409 Conflict</code>', 'Xung đột trạng thái (trùng email, sửa bản cũ)'],
          ['', '<code>422 Unprocessable Content</code>', 'Cú pháp đúng nhưng dữ liệu vi phạm quy tắc nghiệp vụ/validate'],
          ['', '<code>429 Too Many Requests</code>', 'Vượt giới hạn tốc độ; kèm <code>Retry-After</code>'],
          ['5xx Lỗi do server', '<code>500 Internal Server Error</code>', 'Lỗi không lường trước'],
          ['', '<code>502/503/504</code>', 'Gateway lỗi / quá tải, bảo trì / hết thời gian chờ'],
        ]),
        tip('Quy tắc nhớ nhanh: <strong>4xx = bạn gửi sai, đừng thử lại y nguyên; 5xx = tôi lỗi, có thể thử lại sau</strong>. Đừng trả <code>200</code> kèm <code>{"error": …}</code>: client và công cụ giám sát sẽ hiểu sai.'),

        h('4. Header quan trọng'),
        table(['Header', 'Ý nghĩa'], [
          ['<code>Content-Type</code>', 'Định dạng body bạn <em>đang gửi</em> (<code>application/json</code>)'],
          ['<code>Accept</code>', 'Định dạng client <em>muốn nhận</em>'],
          ['<code>Authorization</code>', 'Thông tin xác thực: <code>Bearer &lt;token&gt;</code> hoặc <code>Basic …</code>'],
          ['<code>Location</code>', 'URL của tài nguyên vừa tạo / nơi chuyển hướng tới'],
          ['<code>Cache-Control</code>, <code>ETag</code>, <code>If-None-Match</code>', 'Cache và kiểm tra bản mới (trả 304 để tiết kiệm băng thông)'],
          ['<code>Retry-After</code>', 'Bao lâu nữa nên thử lại (với 429/503)'],
          ['<code>Idempotency-Key</code>', 'Chống xử lý lặp cho POST'],
        ]),
        warn('Không đặt thông tin nhạy cảm (token, mật khẩu, CCCD) vào <strong>URL/query string</strong>: chúng bị ghi vào log của server, proxy và lịch sử trình duyệt. Dùng header hoặc body, và luôn dùng <strong>HTTPS</strong>.'),

        h('5. Thiết kế REST'),
        p('REST là phong cách thiết kế: coi mọi thứ là <strong>tài nguyên</strong> có URL riêng, thao tác bằng các method HTTP chuẩn, phi trạng thái. URL là <em>danh từ số nhiều</em>, hành vi nằm ở method.'),
        table(['Mục đích', 'Request', 'Phản hồi thường gặp'], [
          ['Danh sách', '<code>GET /books</code>', '200 + danh sách (có phân trang)'],
          ['Chi tiết', '<code>GET /books/42</code>', '200 hoặc 404'],
          ['Tạo', '<code>POST /books</code>', '201 + <code>Location</code>'],
          ['Thay toàn bộ', '<code>PUT /books/42</code>', '200 hoặc 204'],
          ['Sửa một phần', '<code>PATCH /books/42</code>', '200 hoặc 204'],
          ['Xoá', '<code>DELETE /books/42</code>', '204'],
          ['Tài nguyên con', '<code>GET /members/7/loans</code>', '200'],
          ['Hành động nghiệp vụ', '<code>POST /loans/15/return</code>', '200 (coi "trả sách" là một sự kiện)'],
        ]),
        ul([
          '<strong>Sai:</strong> <code>/getBooks</code>, <code>/book/delete?id=42</code>, <code>/createLoan</code>: động từ trong URL.',
          '<strong>Phân trang:</strong> <code>?page=0&amp;size=20</code> (đơn giản) hoặc <em>cursor</em> <code>?after=B042&amp;limit=20</code> (ổn định hơn khi dữ liệu thay đổi). Luôn đặt giới hạn tối đa cho <code>size</code>.',
          '<strong>Lọc và sắp xếp:</strong> <code>?status=OVERDUE&amp;sort=dueOn,asc</code>.',
          '<strong>Phiên bản:</strong> <code>/v1/books</code>, hoặc qua header. Chỉ tạo phiên bản mới khi buộc phải đổi theo cách phá vỡ client cũ. (Spring Framework 7 có hỗ trợ versioning gốc, bài 35.)',
          'Đừng lộ cấu trúc bảng DB ra API: dùng DTO riêng (<code>record</code>).',
        ]),
        code(J`
{
  "items": [
    { "id": "B001", "title": "Clean Code", "available": true },
    { "id": "B002", "title": "Effective Java", "available": false }
  ],
  "page": 0,
  "size": 20,
  "totalItems": 57
}
`, { lang: 'json', title: 'Danh sách có phân trang' }),

        h('6. Định dạng lỗi thống nhất: Problem Details'),
        p('Mọi lỗi nên có cùng một hình dạng để client xử lý đồng nhất. Chuẩn <strong>RFC 9457 Problem Details</strong> (<code>application/problem+json</code>) được Spring hỗ trợ sẵn qua <code>ProblemDetail</code> (bài 34):'),
        code(J`
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://example.com/problems/loan-limit",
  "title": "Vượt giới hạn mượn",
  "status": 422,
  "detail": "Hội viên M001 đã mượn 3/3 tài liệu.",
  "instance": "/loans",
  "errors": [ { "field": "memberId", "message": "đã đạt giới hạn" } ]
}
`, { lang: 'json' }),
        ul([
          'Thông điệp cho <strong>máy</strong>: <code>type</code>, <code>status</code> (ổn định). Cho <strong>người</strong>: <code>title</code>, <code>detail</code>.',
          'Không lộ stack trace, đường dẫn file hay câu SQL trong thông báo lỗi.',
        ]),

        h('7. JSON'),
        code(J`
{
  "id": "B001",
  "title": "Clean Code",
  "year": 2008,
  "price": "29.90",
  "tags": ["design", "refactoring"],
  "borrowedAt": "2026-12-04T09:30:00Z",
  "dueOn": "2026-12-25",
  "returnedAt": null,
  "publisher": { "name": "Prentice Hall" }
}
`, { lang: 'json' }),
        ul([
          'Kiểu: object <code>{}</code>, array <code>[]</code>, string, number, boolean, <code>null</code>. <strong>Không có comment, không có dấu phẩy thừa</strong>, key phải trong dấu nháy kép.',
          '<strong>Ngày giờ</strong>: chuỗi ISO-8601 (<code>2026-12-04T09:30:00Z</code> cho <code>Instant</code>, <code>2026-12-25</code> cho <code>LocalDate</code>), khớp với <code>java.time</code> ở bài 16.',
          '<strong>Tiền</strong>: dùng chuỗi ("29.90") hoặc số nguyên theo đơn vị nhỏ nhất (<code>2990</code> cent). Số thực làm mất độ chính xác, và JavaScript chỉ chính xác tới 2^53.',
          '<strong>Tên field</strong>: camelCase, nhất quán; quyết định rõ <code>null</code> hay vắng mặt có nghĩa gì.',
        ]),
        h3('Đọc/ghi JSON bằng Jackson'),
        code(J`
import tools.jackson.databind.json.JsonMapper;

record Book(String id, String title, int year) { }

JsonMapper mapper = JsonMapper.builder().build();        // tạo một lần, dùng lại (an toàn đa luồng)

String json = mapper.writeValueAsString(new Book("B001", "Clean Code", 2008));
// {"id":"B001","title":"Clean Code","year":2008}

Book book = mapper.readValue(json, Book.class);
`),
        note('Đoạn trên theo <strong>Jackson 3</strong> (gói <code>tools.jackson</code>), phiên bản mà Spring Boot 4 dùng; các exception của nó là unchecked. Jackson 2 dùng <code>com.fasterxml.jackson.databind.ObjectMapper</code> và ném <code>IOException</code>. Annotation như <code>@JsonProperty</code> vẫn nằm ở <code>com.fasterxml.jackson.annotation</code>. Hãy đối chiếu tài liệu của phiên bản bạn dùng; bài 36 sẽ đi sâu.'),

        h('8. Thực hành với công cụ'),
        code(J`
# GET
curl -i "http://localhost:8080/api/books?query=clean"

# POST JSON
curl -i -X POST http://localhost:8080/api/loans \
     -H "Content-Type: application/json" \
     -d '{"memberId":"M001","itemId":"B001"}'

# Xem chỉ header / dùng token
curl -I http://localhost:8080/api/books
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/me
`, { lang: 'bash', title: 'curl' }),
        code(J`
// HttpClient của JDK
var client = HttpClient.newHttpClient();
var request = HttpRequest.newBuilder(URI.create("http://localhost:8080/api/loans"))
    .header("Content-Type", "application/json")
    .POST(HttpRequest.BodyPublishers.ofString("{\"memberId\":\"M001\",\"itemId\":\"B001\"}"))
    .build();

HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
System.out.println(response.statusCode() + " " + response.body());
`),
        code(J`
// Máy chủ HTTP tối giản có sẵn trong JDK (đủ để học và thử nghiệm)
import com.sun.net.httpserver.HttpServer;

void main() throws IOException {
    var server = HttpServer.create(new InetSocketAddress(8080), 0);
    server.createContext("/api/hello", exchange -> {
        byte[] body = "{\"message\":\"xin chào\"}".getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(200, body.length);
        try (var out = exchange.getResponseBody()) { out.write(body); }
    });
    server.start();
    System.out.println("http://localhost:8080/api/hello");
}
`, { title: 'MiniServer.java' }),
        tip('Tài liệu hoá API bằng <strong>OpenAPI</strong> (Swagger): một file mô tả mọi endpoint, tham số, mẫu request/response. Ở Spring bạn có thể sinh nó tự động (bài 33–35), và client có thể được sinh từ chính file này.'),
      ],
      summary: [
        'HTTP: method + URL + header + body; phản hồi bằng status code. Phi trạng thái.',
        'Chọn method theo ý nghĩa; hiểu safe/idempotent để thử lại an toàn; POST nhạy cảm cần <code>Idempotency-Key</code>.',
        '4xx lỗi client, 5xx lỗi server; trả đúng code, đừng "200 kèm lỗi".',
        'REST: tài nguyên là danh từ số nhiều, có phân trang, lọc, sắp xếp, lỗi thống nhất (Problem Details).',
        'JSON: ngày giờ ISO-8601, tiền không dùng số thực; Jackson để chuyển đổi.',
      ],
      exercises: [
        { title: 'Đọc HTTP thô', desc: 'Dùng <code>curl -v https://example.com</code> (hoặc tab Network của trình duyệt), chỉ ra: method, đường dẫn, các header request quan trọng, status code và header response (<code>Content-Type</code>, <code>Cache-Control</code>…).', hint: 'Dòng bắt đầu bằng <code>&gt;</code> là request, <code>&lt;</code> là response.' },
        { title: 'Thiết kế API Thư viện', desc: 'Liệt kê toàn bộ endpoint cho ứng dụng Thư viện (tài liệu, hội viên, mượn/trả, báo cáo): URL, method, status code thành công và lỗi, phân trang/lọc. Viết thành file Markdown hoặc OpenAPI YAML.', hint: '“Trả sách” có thể là <code>POST /loans/{id}/return</code>; báo cáo quá hạn là <code>GET /loans?status=OVERDUE</code>.' },
        { title: 'Máy chủ mini', desc: 'Dùng <code>HttpServer</code> dựng <code>GET /api/books</code> trả JSON (Jackson), hỗ trợ <code>?query=</code>, và trả 404 dạng Problem Details cho đường dẫn lạ. Thử bằng curl.', hint: 'Đặt <code>Content-Type: application/problem+json</code> cho lỗi; đọc query bằng <code>exchange.getRequestURI().getQuery()</code>.' },
        { title: 'Retry an toàn', desc: 'Viết client gọi một API cố tình lỗi ngẫu nhiên (503 / timeout). Chỉ retry với method idempotent và lỗi 5xx/timeout; tôn trọng <code>Retry-After</code>; tối đa 3 lần với backoff tăng dần.', hint: 'Giải thích vì sao KHÔNG nên retry tự động một <code>POST</code> không có <code>Idempotency-Key</code>.' },
      ],
      quiz: [
        { q: 'Gọi <code>DELETE /books/7</code> hai lần liên tiếp, điều nào đúng?', options: ['Chắc chắn tạo hai kết quả khác nhau', 'DELETE là idempotent: trạng thái cuối cùng giống nhau', 'DELETE là safe', 'Không dùng được retry'], answer: 1, explain: 'Sau lần xoá thứ nhất, sách đã không còn; lần hai có thể trả 404 nhưng trạng thái cuối không thay đổi. Vì thế DELETE là idempotent (nhưng không safe).' },
        { q: 'Server từ chối vì người dùng đã đăng nhập nhưng không đủ quyền, nên trả?', options: ['401', '403', '404', '500'], answer: 1, explain: '401 là chưa xác thực; 403 là đã xác thực nhưng không được phép.' },
        { q: 'Vì sao không nên trả <code>200 OK</code> kèm body <code>{"error": "…"}</code>?', options: ['Vì JSON không có field error', 'Vì client, cache và công cụ giám sát dựa vào status code để biết thành công hay thất bại', 'Vì HTTP cấm', 'Vì tốn băng thông'], answer: 1, explain: 'Status code là hợp đồng chung của HTTP; sai code làm hỏng cache, retry, metrics và xử lý lỗi tự động.' },
        { q: 'Cách biểu diễn giá tiền trong JSON an toàn nhất?', options: ['Số thực <code>29.9</code>', 'Chuỗi <code>"29.90"</code> hoặc số nguyên đơn vị nhỏ nhất', 'Chuỗi có ký hiệu <code>"$29.9"</code>', 'Mảng hai phần tử'], answer: 1, explain: 'Số thực nhị phân gây sai số; dùng chuỗi thập phân hoặc số nguyên theo cent/đồng.' },
      ],
    },

    /* ───────────────────────── BÀI 28 ───────────────────────── */
    28: {
      time: '140 phút', level: 'Trung cấp',
      goals: [
        'Viết unit test rõ ràng theo mẫu Arrange–Act–Assert với JUnit 5',
        'Dùng assertion mạnh và dễ đọc của AssertJ',
        'Viết test tham số hoá để phủ nhiều trường hợp ngắn gọn',
        'Phân biệt dummy/stub/mock/fake/spy; dùng Mockito đúng chỗ',
        'Áp dụng TDD cơ bản và các nguyên tắc để test bền vững',
      ],
      blocks: [
        h('1. Vì sao và test cái gì?'),
        p('Test tự động là <strong>lưới an toàn</strong> cho việc thay đổi code: bạn dám tái cấu trúc, nâng cấp Spring/Java mà biết ngay nếu làm hỏng gì. Test cũng là tài liệu sống mô tả hành vi mong đợi.'),
        code(J`
        ▲  Ít, chậm, mong manh      E2E / UI          (vài chục)
       ╱ ╲
      ╱   ╲                         Integration       (hàng trăm: DB thật, HTTP, Spring context)
     ╱     ╲
    ╱───────╲  Nhiều, nhanh        Unit test         (hàng nghìn: một lớp, chạy mili-giây)
`, { lang: 'text', title: 'Kim tự tháp kiểm thử' }),
        p('Nguyên tắc <strong>FIRST</strong> cho unit test: <strong>F</strong>ast (nhanh), <strong>I</strong>ndependent (độc lập, không phụ thuộc thứ tự), <strong>R</strong>epeatable (chạy ở đâu cũng cùng kết quả), <strong>S</strong>elf-validating (tự báo đạt/không đạt), <strong>T</strong>imely (viết kịp thời, gần lúc viết code).'),

        h('2. Thiết lập (Maven)'),
        code(J`
<dependencies>
  <dependency>
    <groupId>org.junit.jupiter</groupId>
    <artifactId>junit-jupiter</artifactId>
    <version>5.13.4</version>
    <scope>test</scope>
  </dependency>
  <dependency>
    <groupId>org.mockito</groupId>
    <artifactId>mockito-junit-jupiter</artifactId>
    <version>5.18.0</version>
    <scope>test</scope>
  </dependency>
  <dependency>
    <groupId>org.assertj</groupId>
    <artifactId>assertj-core</artifactId>
    <version>3.27.3</version>
    <scope>test</scope>
  </dependency>
</dependencies>
`, { lang: 'xml' }),
        note('Spring Boot Starter Test (<code>spring-boot-starter-test</code>) gom sẵn JUnit, Mockito, AssertJ nên bạn không phải khai báo từng cái. Các phiên bản JUnit mới giữ API Jupiter quen thuộc, nên những gì học ở đây vẫn dùng được. Test chạy bằng <code>./mvnw test</code>.'),

        h('3. JUnit 5 cơ bản'),
        p('Ví dụ đối tượng được test:'),
        code(J`
public class PriceCalculator {
    public long totalWithDiscount(long amount, String tier) {
        if (amount < 0) throw new IllegalArgumentException("amount phải >= 0");
        return switch (tier) {
            case "VIP"   -> Math.round(amount * 0.8);
            case "STAFF" -> Math.round(amount * 0.7);
            default      -> amount;
        };
    }
}
`),
        code(J`
import org.junit.jupiter.api.*;
import static org.junit.jupiter.api.Assertions.*;

class PriceCalculatorTest {

    private PriceCalculator calculator;

    @BeforeEach
    void setUp() {                                   // chạy trước MỖI test: mỗi test có đối tượng riêng
        calculator = new PriceCalculator();
    }

    @Test
    @DisplayName("VIP được giảm 20%")
    void vipGetsTwentyPercentOff() {
        // Arrange
        long amount = 1_000_000;
        // Act
        long total = calculator.totalWithDiscount(amount, "VIP");
        // Assert
        assertEquals(800_000, total);
    }

    @Test
    void rejectsNegativeAmount() {
        var ex = assertThrows(IllegalArgumentException.class,
                () -> calculator.totalWithDiscount(-1, "VIP"));
        assertTrue(ex.getMessage().contains("amount"));
    }
}
`, { title: 'PriceCalculatorTest.java' }),
        table(['Annotation', 'Ý nghĩa'], [
          ['<code>@Test</code>', 'Đánh dấu một test'],
          ['<code>@BeforeEach</code> / <code>@AfterEach</code>', 'Chạy trước/sau mỗi test'],
          ['<code>@BeforeAll</code> / <code>@AfterAll</code>', 'Chạy một lần cho cả lớp (method phải <code>static</code>)'],
          ['<code>@DisplayName</code>', 'Tên dễ đọc hiển thị trong báo cáo'],
          ['<code>@Nested</code>', 'Gom test theo ngữ cảnh trong lớp lồng'],
          ['<code>@Disabled</code>', 'Tạm bỏ qua (kèm lý do)'],
          ['<code>@Timeout</code>', 'Fail nếu chạy quá lâu'],
          ['<code>@TempDir</code>', 'Thư mục tạm tự dọn dẹp, tiện cho test file'],
        ]),
        code(J`
// Nhiều assertion cùng lúc: báo MỌI lỗi thay vì dừng ở lỗi đầu tiên
assertAll("thông tin người dùng",
    () -> assertEquals("An", user.name()),
    () -> assertEquals("an@example.com", user.email()),
    () -> assertTrue(user.active()));

@Nested
class WhenAmountIsZero {
    @Test void returnsZero() { assertEquals(0, calculator.totalWithDiscount(0, "VIP")); }
}
`),
        warn('Mỗi test <strong>độc lập</strong>: không dùng biến static khả biến hoặc phụ thuộc thứ tự chạy. JUnit có thể chạy test theo thứ tự bất kỳ (và song song nếu bật).'),

        h('4. Test tham số hoá'),
        p('Cùng một logic, nhiều bộ dữ liệu, mà không phải copy-paste test:'),
        code(J`
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.*;

@ParameterizedTest(name = "{0}đ hạng {1} → {2}đ")
@CsvSource({
    "1000000, VIP,    800000",
    "1000000, STAFF,  700000",
    "1000000, NORMAL, 1000000",
    "0,       VIP,    0",
})
void appliesTierDiscount(long amount, String tier, long expected) {
    assertEquals(expected, calculator.totalWithDiscount(amount, tier));
}

@ParameterizedTest
@ValueSource(longs = { -1, -100, Long.MIN_VALUE })
void rejectsAnyNegativeAmount(long amount) {
    assertThrows(IllegalArgumentException.class, () -> calculator.totalWithDiscount(amount, "VIP"));
}

@ParameterizedTest
@MethodSource("invalidEmails")
void rejectsInvalidEmail(String email) {
    assertThrows(IllegalArgumentException.class, () -> new Email(email));
}
static Stream<String> invalidEmails() { return Stream.of("", " ", "no-at-sign", "@no-local"); }
`),

        h('5. AssertJ — assertion dễ đọc'),
        p('AssertJ cho bạn viết assertion theo kiểu <em>fluent</em>, gợi ý tự động trong IDE và thông báo lỗi chi tiết hơn <code>assertEquals</code>.'),
        code(J`
import static org.assertj.core.api.Assertions.*;

assertThat(total).isEqualTo(800_000);
assertThat(name).isNotBlank().startsWith("A").hasSize(2);

assertThat(books)
    .hasSize(3)
    .extracting(Book::title)
    .containsExactlyInAnyOrder("Clean Code", "Effective Java", "Refactoring");

assertThat(users).filteredOn(User::active).allSatisfy(u -> assertThat(u.email()).contains("@"));

assertThat(order).usingRecursiveComparison().isEqualTo(expectedOrder);    // so sánh từng field

assertThatThrownBy(() -> calculator.totalWithDiscount(-1, "VIP"))
    .isInstanceOf(IllegalArgumentException.class)
    .hasMessageContaining("amount");

assertThat(Optional.of("x")).contains("x");
assertThat(map).containsEntry("a", 1).doesNotContainKey("z");
`),

        h('6. Test double và Mockito'),
        p('Class thật thường phụ thuộc DB, mạng, email, đồng hồ. Với unit test, bạn thay chúng bằng <strong>test double</strong>:'),
        table(['Loại', 'Là gì', 'Ví dụ'], [
          ['<strong>Dummy</strong>', 'Chỉ để đủ tham số, không được dùng', '<code>null</code> hoặc object rỗng'],
          ['<strong>Stub</strong>', 'Trả câu trả lời cố định', 'Repository luôn trả một user'],
          ['<strong>Mock</strong>', 'Ghi lại lời gọi để bạn <em>kiểm tra</em> sau đó', 'Xác nhận <code>notifier.send()</code> được gọi đúng 1 lần'],
          ['<strong>Fake</strong>', 'Cài đặt thật nhưng đơn giản', 'Repository lưu trong <code>HashMap</code>'],
          ['<strong>Spy</strong>', 'Object thật nhưng theo dõi/ghi đè một phần', 'Hiếm khi cần'],
        ]),
        code(J`
public class OrderService {
    private final OrderRepository repo;
    private final Notifier notifier;

    public OrderService(OrderRepository repo, Notifier notifier) {
        this.repo = repo;
        this.notifier = notifier;
    }

    public Order place(Order order) {
        if (order.items().isEmpty()) throw new IllegalArgumentException("Đơn hàng trống");
        Order saved = repo.save(order);
        notifier.orderPlaced(saved);
        return saved;
    }
}
`, { title: 'Đối tượng được test' }),
        code(J`
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock OrderRepository repo;
    @Mock Notifier notifier;
    @InjectMocks OrderService service;               // tạo OrderService và tiêm hai mock vào constructor

    @Test
    void savesOrderAndNotifies() {
        var order = new Order(List.of(new Item("B001", 1)));
        var saved = new Order(77L, order.items());
        when(repo.save(order)).thenReturn(saved);            // stub: dạy mock cách trả lời

        Order result = service.place(order);

        assertThat(result.id()).isEqualTo(77L);
        verify(notifier).orderPlaced(saved);                  // mock: xác nhận tương tác quan trọng
    }

    @Test
    void doesNotSaveEmptyOrder() {
        assertThatThrownBy(() -> service.place(new Order(List.of())))
            .isInstanceOf(IllegalArgumentException.class);

        verifyNoInteractions(repo, notifier);                 // không được lưu cũng không được gửi thông báo
    }

    @Test
    void capturesWhatWasSaved() {
        var captor = ArgumentCaptor.forClass(Order.class);
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        service.place(new Order(List.of(new Item("B001", 2))));

        verify(repo).save(captor.capture());
        assertThat(captor.getValue().items()).hasSize(1);
    }

    @Test
    void propagatesRepositoryFailure() {
        when(repo.save(any())).thenThrow(new IllegalStateException("DB down"));
        assertThatThrownBy(() -> service.place(new Order(List.of(new Item("B001", 1)))))
            .isInstanceOf(IllegalStateException.class);
        verify(notifier, never()).orderPlaced(any());
    }
}
`, { title: 'OrderServiceTest.java' }),
        warn('Đừng lạm dụng mock. Quá nhiều <code>verify</code> làm test dính chặt vào <em>cách cài đặt</em>, bạn tái cấu trúc code bên trong mà hành vi không đổi thì test vẫn hỏng. Ưu tiên <strong>kiểm tra kết quả/trạng thái</strong>; chỉ <code>verify</code> những tương tác là hành vi quan trọng (gửi mail, lưu dữ liệu). Với repository, thường một <strong>fake</strong> trong bộ nhớ làm test dễ đọc hơn là hàng chục dòng <code>when(...)</code>.'),
        note('Quy tắc: <strong>đừng mock thứ bạn không sở hữu</strong> (thư viện bên thứ ba, <code>HttpClient</code>) mà hãy bọc nó sau interface của bạn rồi mock interface đó. Đừng mock value object như <code>record</code>, hãy tạo thật. Mockito strict stubs (mặc định với <code>MockitoExtension</code>) sẽ báo lỗi nếu bạn khai báo stub mà không dùng: một cách bắt code thừa.'),
        code(J`
// Thời gian là phụ thuộc: tiêm Clock (bài 23) để test lặp lại được
@Test
void subscriptionExpiresAtDeadline() {
    var clock = Clock.fixed(Instant.parse("2026-12-04T00:00:00Z"), ZoneOffset.UTC);
    var service = new SubscriptionService(clock);

    var sub = new Subscription(Instant.parse("2026-12-03T23:59:59Z"));
    assertThat(service.isExpired(sub)).isTrue();
}
`),

        h('7. TDD — viết test trước'),
        ol([
          '<strong>Red:</strong> viết một test nhỏ cho hành vi chưa có; chạy, thấy nó <em>fail</em> (xác nhận test thật sự kiểm tra được gì).',
          '<strong>Green:</strong> viết code đơn giản nhất để test qua.',
          '<strong>Refactor:</strong> dọn code (và test) khi mọi thứ đang xanh. Lặp lại với hành vi kế tiếp.',
        ]),
        code(J`
// Vòng 1 (Red): test fail vì chưa có class
@Test void zeroItemsCostsZero() { assertThat(new Cart().total()).isZero(); }

// Vòng 2: thêm một mặt hàng; Vòng 3: nhiều mặt hàng; Vòng 4: mã giảm giá …
// Mỗi vòng chỉ vài phút, và luôn có test xanh để tựa vào.
`),
        tip('TDD không bắt buộc cho mọi dòng code, nhưng rất hiệu quả cho <strong>logic nghiệp vụ phức tạp</strong> và khi sửa lỗi: viết test tái hiện lỗi (fail) trước, rồi sửa cho xanh. Lỗi đó sẽ không bao giờ quay lại âm thầm.'),

        h('8. Thực hành để test bền vững'),
        ul([
          '<strong>Kiểm tra hành vi, không kiểm tra cài đặt.</strong> Test nên sống sót khi bạn đổi cách làm bên trong.',
          '<strong>Mỗi test một khái niệm</strong>, tên nói rõ: <code>rejectsLoanWhenMemberHasThreeItems</code>.',
          '<strong>Không có logic trong test</strong> (<code>if</code>, vòng lặp tính kết quả mong đợi): dùng giá trị viết sẵn.',
          '<strong>Xác định (deterministic):</strong> không <code>Thread.sleep</code>, không giờ thật, không ngẫu nhiên không seed. Với bất đồng bộ dùng thư viện như <em>Awaitility</em>.',
          '<strong>Cùng cố gắng test các nhánh biên:</strong> rỗng, null, 0, âm, lớn nhất, trùng lặp.',
          '<strong>Độ phủ (coverage)</strong> (JaCoCo) giúp tìm vùng chưa test; nó không chứng minh test tốt. Đừng đuổi theo con số 100%.',
          'Đặt tên: unit test <code>*Test</code> chạy ở phase <code>test</code> (Surefire); integration test <code>*IT</code> chạy ở <code>verify</code> (Failsafe).',
          'Test hỏng ngẫu nhiên (flaky) phải sửa hoặc cô lập ngay, vì chúng khiến cả đội mất niềm tin vào bộ test.',
        ]),
      ],
      summary: [
        'Mẫu Arrange–Act–Assert; mỗi test độc lập, nhanh và xác định.',
        'JUnit 5: <code>@Test</code>, <code>@BeforeEach</code>, <code>@ParameterizedTest</code>, <code>assertThrows</code>, <code>assertAll</code>.',
        'AssertJ cho assertion dễ đọc: <code>assertThat(...)</code>, <code>extracting</code>, <code>assertThatThrownBy</code>.',
        'Mockito: stub bằng <code>when</code>, kiểm tra tương tác bằng <code>verify</code>, nhưng đừng lạm dụng mock; ưu tiên fake và kiểm tra kết quả.',
        'TDD: Red → Green → Refactor. Tiêm <code>Clock</code> cho code phụ thuộc thời gian.',
      ],
      exercises: [
        { title: 'Test cho PriceCalculator', desc: 'Viết đầy đủ test cho <code>PriceCalculator</code>: các hạng, biên (0, <code>Long.MAX_VALUE</code> cẩn thận tràn số), số âm; dùng <code>@ParameterizedTest</code> ở nơi hợp lý.', hint: 'Nhân <code>Long.MAX_VALUE</code> với 0,8 bằng <code>double</code> mất độ chính xác. Đây là lỗi thật mà test biên sẽ phát hiện; hãy sửa code.' },
        { title: 'Test OrderService với mock và với fake', desc: 'Viết bài test như trên bằng Mockito; sau đó viết lại bằng <code>InMemoryOrderRepository</code> (fake) và một <code>Notifier</code> ghi vào list. So sánh độ dễ đọc và độ bền khi bạn tái cấu trúc.', hint: 'Thử đổi <code>place</code> để gọi <code>repo.save</code> hai lần rồi dùng lại: test nào hỏng?' },
        { title: 'TDD một kata', desc: 'Làm kata <strong>String Calculator</strong> (<code>add("1,2,3") = 6</code>, dấu phân cách tuỳ chọn, số âm ném exception) hoàn toàn theo TDD, commit sau mỗi vòng Red/Green.', hint: 'Mỗi vòng chỉ thêm một yêu cầu; commit message ghi rõ "test: …" / "feat: …".' },
        { title: 'Test dùng Clock', desc: 'Viết <code>LateFeeCalculator</code> tính tiền phạt dựa trên số ngày quá hạn (so với <code>Clock</code> được tiêm). Test các ngày: đúng hạn, trễ 1 ngày, trễ 30 ngày, qua nửa đêm giữa hai múi giờ.', hint: '<code>Clock.fixed(instant, zone)</code>; chú ý múi giờ khi quy ra ngày.' },
      ],
      quiz: [
        { q: 'Mẫu cấu trúc test nào đúng?', options: ['Assert → Act → Arrange', 'Arrange → Act → Assert', 'Act → Arrange → Assert', 'Không cần cấu trúc'], answer: 1, explain: 'Chuẩn bị dữ liệu, thực hiện hành vi, rồi kiểm tra kết quả.' },
        { q: 'Test nào dễ bị vỡ khi bạn tái cấu trúc bên trong mà hành vi không đổi?', options: ['Test kiểm tra giá trị trả về', 'Test có hàng loạt <code>verify</code> trên từng lời gọi nội bộ', 'Test dùng fake', 'Test có tên rõ'], answer: 1, explain: 'Verify quá chi tiết gắn test vào cách cài đặt. Ưu tiên kiểm tra kết quả và chỉ verify tương tác quan trọng.' },
        { q: 'Vì sao nên tiêm <code>Clock</code> vào class thay vì gọi <code>Instant.now()</code>?', options: ['Instant.now() chậm', 'Cho phép dùng đồng hồ cố định để test lặp lại được', 'Clock bắt buộc trong Java 25', 'Để dùng mock'], answer: 1, explain: 'Thời gian thật làm test không xác định; <code>Clock.fixed</code> loại bỏ yếu tố đó.' },
        { q: 'Trong TDD, bước "Red" dùng để làm gì?', options: ['Sửa lỗi cú pháp', 'Xác nhận test thật sự fail khi chưa có code, nên nó có khả năng bắt lỗi', 'Dọn dẹp code', 'Chạy coverage'], answer: 1, explain: 'Một test chưa bao giờ fail thì không chắc đang kiểm tra điều gì.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 3 ─────────────────────── */
    p3: {
      time: '10–14 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Chuyển dự án Thư viện (Giai đoạn 1) thành một dự án Java chuyên nghiệp: Maven nhiều module, Git có quy trình, test tự động',
        'Thay lưu trữ file bằng PostgreSQL (JDBC thuần) với schema, index và transaction',
        'Cung cấp REST API tối giản bằng JDK HttpServer và Jackson, có lỗi chuẩn Problem Details',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Lấy ứng dụng <strong>Quản lý thư viện</strong> ở dự án Giai đoạn 1 và <strong>nâng cấp</strong> theo các tiêu chuẩn ngành. Mục tiêu không phải thêm nhiều tính năng mà là nâng chất lượng: cấu trúc, test, dữ liệu, giao diện lập trình, quy trình làm việc.'),

        h('2. Yêu cầu'),
        h3('A. Cấu trúc Maven nhiều module'),
        ul([
          'Parent <code>library-parent</code> (packaging <code>pom</code>) với <code>dependencyManagement</code>, Java 25 (<code>maven.compiler.release</code>), có Maven Wrapper.',
          '<code>core</code>: model (record/sealed), service, interface repository, exception. <strong>Không</strong> phụ thuộc JDBC hay HTTP.',
          '<code>persistence</code>: cài đặt repository bằng JDBC + PostgreSQL; <code>runtime</code> scope cho driver.',
          '<code>api</code>: HTTP server và JSON (Jackson); <code>cli</code> (tuỳ chọn): giữ lại giao diện dòng lệnh cũ.',
          '<code>./mvnw clean verify</code> phải chạy xanh từ máy sạch.',
        ]),
        h3('B. Database PostgreSQL'),
        ul([
          'Schema SQL: <code>members</code>, <code>items</code> (kiểu tài liệu lưu bằng cột <code>type</code> + <code>CHECK</code>), <code>loans</code>; đủ PK, FK, <code>UNIQUE(email)</code>, <code>CHECK</code>.',
          '<strong>Ràng buộc nghiệp vụ trong DB:</strong> một tài liệu chỉ có tối đa một khoản mượn <em>đang mở</em> (gợi ý: partial unique index <code>WHERE returned_on IS NULL</code>).',
          'Index cho các truy vấn thật sự dùng; chứng minh một index bằng <code>EXPLAIN ANALYZE</code> trên 100.000 dòng dữ liệu sinh ra.',
          'Mọi truy vấn dùng <code>PreparedStatement</code>; thao tác cho mượn chạy trong <strong>một transaction</strong>.',
          'Chạy PostgreSQL bằng Docker Compose (<code>compose.yaml</code>) để ai cũng dựng được.',
          'Báo cáo SQL: top 5 tài liệu mượn nhiều nhất, quá hạn theo hội viên, số lượt mượn theo tháng (JOIN, GROUP BY, window function).',
        ]),
        h3('C. REST API'),
        code(J`
GET    /api/items?query=&page=0&size=20     200 + danh sách có phân trang
GET    /api/items/{id}                       200 | 404
POST   /api/members                          201 + Location | 409 (trùng email) | 422 (dữ liệu sai)
POST   /api/loans                            201 | 404 | 409 (đã bị mượn) | 422 (vượt giới hạn)
POST   /api/loans/{id}/return                200 (kèm tiền phạt) | 404 | 409 (đã trả rồi)
GET    /api/reports/overdue                  200
`, { lang: 'text' }),
        ul([
          'Dùng <code>com.sun.net.httpserver.HttpServer</code> + Jackson; thread xử lý bằng virtual thread (<code>setExecutor(Executors.newVirtualThreadPerTaskExecutor())</code>).',
          'Mọi lỗi trả <code>application/problem+json</code> đúng RFC 9457; exception nghiệp vụ ánh xạ sang status code đúng nghĩa, không lộ stack trace.',
          'DTO riêng cho request/response (record); không trả thẳng entity nội bộ.',
          'Viết file <code>openapi.yaml</code> mô tả các endpoint, và kịch bản <code>curl</code> trong README.',
        ]),
        h3('D. Kiểm thử'),
        ul([
          'Unit test cho <code>core</code>: JUnit 5 + AssertJ + Mockito (hoặc fake); test tham số hoá cho quy tắc phạt/giới hạn; <code>Clock.fixed</code> cho thời gian.',
          'Integration test cho <code>persistence</code> với một PostgreSQL thật (Testcontainers là lựa chọn; hoặc Compose cho giai đoạn này). Mỗi test bắt đầu với dữ liệu sạch.',
          'Test API: khởi động server trên cổng ngẫu nhiên và gọi bằng <code>HttpClient</code>.',
          'Phân biệt <code>*Test</code> (Surefire) và <code>*IT</code> (Failsafe); báo cáo JaCoCo cho <code>core</code> ≥ 80% dòng (như một chỉ dẫn, không phải mục tiêu).',
        ]),
        h3('E. Git và quy trình'),
        ul([
          'Repo trên GitHub, <code>.gitignore</code> chuẩn, không có bí mật (cấu hình DB đọc từ biến môi trường).',
          'Làm việc theo GitHub Flow: <strong>ít nhất 6 Pull Request</strong> từ các branch riêng, bạn tự review; thông điệp commit theo Conventional Commits.',
          'Ít nhất một lần <strong>cố ý tạo và giải quyết conflict</strong>; ít nhất một commit sửa lỗi có test tái hiện đi kèm.',
          'Gắn tag <code>v1.0.0</code> khi hoàn thành. README có hướng dẫn build, chạy, test và sơ đồ module.',
          'Tuỳ chọn: workflow GitHub Actions chạy <code>./mvnw verify</code> mỗi PR (chuẩn bị cho bài 66).',
        ]),

        h('3. Cấu trúc đề xuất'),
        code(J`
library/
├── pom.xml                         parent
├── mvnw, mvnw.cmd, .mvn/
├── compose.yaml                    PostgreSQL
├── README.md, openapi.yaml, .gitignore
├── core/                           model, service, repository (interface), exception
├── persistence/
│   ├── src/main/resources/db/schema.sql
│   └── src/main/java/.../JdbcItemRepository.java …
├── api/                            HttpServer, handlers, DTO, ProblemDetail
└── cli/                            (tuỳ chọn)
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Dựng repo, parent POM, tách module <code>core</code>; chuyển code cũ vào; unit test phần phạt/giới hạn', '2 giờ'],
          ['2', 'Compose + schema SQL + <code>JdbcItemRepository/MemberRepository/LoanRepository</code>; integration test', '3 giờ'],
          ['3', 'Giao dịch cho mượn/trả; ràng buộc "một khoản mượn mở"; báo cáo SQL', '2 giờ'],
          ['4', 'REST API, DTO, Problem Details; test API', '3 giờ'],
          ['5', 'Index + <code>EXPLAIN ANALYZE</code>; OpenAPI; README; tag <code>v1.0.0</code>', '2 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Clone về máy sạch, chạy <code>docker compose up -d</code> rồi <code>./mvnw clean verify</code> là xanh.',
          '<code>core</code> không có import <code>java.sql</code> hay <code>com.sun.net.httpserver</code> (kiến trúc sạch).',
          'Không có chỗ nào nối chuỗi vào SQL; thử một đầu vào kiểu <code>\' OR \'1\'=\'1</code> không gây hậu quả.',
          'Hai request đồng thời mượn cùng một tài liệu: chỉ một thành công, cái kia nhận 409 (nhờ ràng buộc DB, không phải <code>if</code> trong code).',
          'Mọi lỗi API đều có <code>type/title/status/detail</code>; không có stack trace trong response.',
          'Lịch sử Git đọc được như một câu chuyện: commit nhỏ, thông điệp rõ, PR có mô tả.',
        ]),
        h3('Mở rộng'),
        ul([
          'Thêm migration có phiên bản (Flyway) thay cho một file schema duy nhất (chuẩn bị cho bài 42).',
          'Phân trang bằng cursor thay cho offset; ETag/<code>If-None-Match</code> cho <code>GET /items/{id}</code>.',
          'Rate limit đơn giản (429 + <code>Retry-After</code>) bằng <code>Semaphore</code> hoặc token bucket.',
          'Chuyển workflow sang Gradle trong một branch riêng và so sánh thời gian build.',
        ]),
      ],
      summary: [
        'Sau dự án này bạn đã có đủ "bộ công cụ nghề": build, version control, SQL, HTTP/JSON và test.',
        'Nhiều thứ ở đây (JDBC thô, HttpServer) sẽ được Spring Boot tự động hoá ở giai đoạn 4–5, và vì đã tự làm tay nên bạn hiểu chúng đang làm gì.',
        'Hãy giữ repo này làm nền cho giai đoạn Spring: bạn sẽ chuyển chính ứng dụng này sang Spring Boot.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
