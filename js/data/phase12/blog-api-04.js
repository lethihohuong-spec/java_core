(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;
  const { file, where } = window.BLOG;

  Object.assign(window.LESSONS, {

    '78-4': {
      time: '240 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Xây đăng ký, đăng nhập và JWT với Spring Security 7 ở chế độ stateless, mặc định từ chối',
        'Chống các tấn công kinh điển: dò email, đoán mật khẩu, giả mạo token, leo thang đặc quyền, vai trò lỗi thời',
        'Cấu hình có kiểm tra khi khởi động (fail-fast) và không có bí mật nào trong repo',
        'Đưa lỗi 401/403 ở tầng filter vào cùng hợp đồng Problem Details; hiểu bẫy "catch-all nuốt AccessDeniedException"',
        'Kiểm chứng bằng test và bằng cách chạy ứng dụng thật qua HTTP',
      ],
      blocks: [
        where('step-04', 'Sau bước này: 65 test xanh. Đây là bước dài nhất.'),
        ...window.BLOG.handsOn('step-04'),

        h('1. Mô hình đe doạ: ta đang phòng thủ trước điều gì?'),
        table(['Kẻ tấn công làm gì', 'Phòng thủ trong bước này'], [
          ['Đoán mật khẩu hàng loạt (brute force, password spraying)', '<code>LoginAttemptLimiter</code>: giới hạn theo email VÀ theo IP, trả 429 + <code>Retry-After</code>'],
          ['Dò xem email nào đã đăng ký (enumeration)', 'Thông điệp lỗi chung cho mọi lý do đăng nhập thất bại; <strong>luôn băm một lần</strong> kể cả khi email không tồn tại (chống đo thời gian)'],
          ['Giả mạo token (sửa payload, <code>alg:none</code>, ký bằng khoá khác, issuer khác, hết hạn)', '<code>NimbusJwtDecoder</code> chỉ chấp nhận HS256, kiểm tra chữ ký, <code>exp</code> và <code>iss</code>'],
          ['Giữ token cũ sau khi bị khoá tài khoản hoặc bị hạ quyền', 'Nạp người dùng từ CSDL <strong>mỗi request</strong>: khoá/đổi vai trò có hiệu lực ngay'],
          ['Tự gán quyền ADMIN lúc đăng ký (<code>"role":"ADMIN"</code> trong body)', 'DTO không có trường <code>role</code>; vai trò luôn là <code>USER</code>'],
          ['Cho mật khẩu quá dài để đánh lừa bcrypt', 'bcrypt chỉ dùng 72 byte đầu: từ chối mật khẩu &gt; 72 byte'],
          ['Làm tràn bộ nhớ bằng cách thử hàng triệu email ngẫu nhiên', 'Bộ đếm là LRU có giới hạn 10.000 khoá'],
        ]),

        h('2. Cấu hình có kiểm tra, không bí mật trong repo'),
        file('step-04', 'src/main/java/com/acme/blog/config/AppProperties.java', { from: '@Validated', to: 'public record Login' }),
        file('step-04', 'src/main/java/com/acme/blog/security/JwtConfig.java'),
        ul([
          '<code>app.jwt.secret</code> <strong>không có giá trị mặc định</strong>: thiếu <code>JWT_SECRET</code> thì ứng dụng không khởi động. Một giá trị mặc định "cho tiện" sẽ bị quên đổi và biến thành khoá production.',
          'Khoá &lt; 32 byte bị từ chối ngay lúc khởi động (<code>JwtConfigTest</code>): HS256 cần khoá đủ dài.',
          '<code>.macAlgorithm(MacAlgorithm.HS256)</code>: bộ giải mã <strong>chỉ</strong> chấp nhận HS256, nên token <code>alg: none</code> hay thuật toán khác bị từ chối.',
          '<code>JwtValidators.createDefaultWithIssuer</code> kiểm tra cả hạn (<code>exp</code>, <code>nbf</code>) lẫn <code>iss</code>.',
        ]),
        note('HS256 (khoá đối xứng) hợp lý khi <strong>một</strong> dịch vụ vừa phát hành vừa kiểm tra token. Khi nhiều dịch vụ cùng kiểm tra, dùng khoá bất đối xứng (RS256/ES256) hoặc uỷ quyền cho Keycloak (bài 48). Đây là ADR-0002.'),

        h('3. Phát hành token và nạp người dùng từ CSDL'),
        file('step-04', 'src/main/java/com/acme/blog/security/JwtService.java', { from: 'public IssuedToken issue', to: 'public record IssuedToken' }),
        p('Claim <code>roles</code> chỉ mang tính thông tin cho client. <strong>Server không dựa vào nó</strong>:'),
        file('step-04', 'src/main/java/com/acme/blog/security/DbBackedJwtAuthenticationConverter.java'),
        warn('<strong>Đánh đổi có chủ đích:</strong> mỗi request có xác thực tốn <em>một truy vấn theo khoá chính</em>. Đổi lại, khoá tài khoản và đổi vai trò có hiệu lực <strong>ngay</strong> thay vì đợi token hết hạn (tới 30 phút). Nếu đo thấy là điểm nghẽn, hãy thêm bộ nhớ đệm vài giây và chấp nhận độ trễ đó cho việc khoá tài khoản. Ghi quyết định này thành ADR (ta làm ở bước 11).'),
        note('Bộ chuyển đổi này <strong>cố ý không phải Spring bean</strong>. Bản đầu của tôi là <code>@Component</code> và làm hỏng <code>@WebMvcTest</code>: lát cắt web tự nạp mọi bean kiểu <code>Converter</code>, kéo theo <code>UserRepository</code> mà lát cắt không có. Xem bảng lỗi ở mục 9.'),

        h('4. SecurityConfig: mặc định từ chối'),
        file('step-04', 'src/main/java/com/acme/blog/security/SecurityConfig.java'),
        ul([
          '<strong>Mặc định mọi thứ phải xác thực</strong> (<code>anyRequest().authenticated()</code>); ta chỉ <em>mở</em> những gì cần mở, liệt kê tường minh. Thêm endpoint mới mà quên khai báo thì nó an toàn mặc định, không phải mở toang.',
          '<strong>CSRF tắt là đúng ở đây</strong>: CSRF chỉ nhắm vào xác thực bằng <em>cookie</em> trình duyệt tự gửi. Ta dùng header <code>Authorization</code> (trình duyệt không tự gửi) và không có session.',
          '<strong>CORS mặc định đóng</strong>: danh sách origin lấy từ cấu hình và mặc định rỗng. Không cho phép credentials.',
          '<code>PasswordEncoderFactories.createDelegatingPasswordEncoder()</code> lưu mật khẩu dạng <code>{bcrypt}$2a$…</code>: sau này đổi thuật toán không phá mật khẩu cũ vì tiền tố cho biết thuật toán.',
        ]),

        h('5. Lỗi bảo mật đi qua cùng hợp đồng Problem Details'),
        p('Lỗi 401/403 xảy ra ở <em>tầng filter</em>, trước khi tới controller, nên <code>@RestControllerAdvice</code> không thấy chúng. Mặc định Spring Security trả thân rỗng. Ta chuyển chúng sang <code>HandlerExceptionResolver</code> để chính <code>GlobalExceptionHandler</code> tạo phản hồi:'),
        file('step-04', 'src/main/java/com/acme/blog/security/ProblemAuthenticationEntryPoint.java', { from: 'class ProblemAuthenticationEntryPoint', to: '    @Override' }),
        file('step-04', 'src/main/java/com/acme/blog/web/error/GlobalExceptionHandler.java', { from: 'bảo mật', to: 'handleAccessDenied' }),
        warn('<strong>Bẫy kinh điển:</strong> nếu có handler <code>@ExceptionHandler(Exception.class)</code> ở cuối mà <em>không</em> có handler riêng cho <code>AccessDeniedException</code>, thì lỗi từ <code>@PreAuthorize</code> ném trong controller sẽ bị handler chung nuốt và trả <strong>500</strong> thay vì 403. Handler cụ thể hơn luôn thắng, nên hai handler bảo mật ở trên là <strong>bắt buộc</strong>. (Bước 8 dùng <code>@PreAuthorize</code> và test bảng quyền ở bước 9 sẽ bắt lỗi này nếu bạn quên.)'),
        p('Thông điệp 401 cố ý <strong>chung chung</strong>: không cho biết token sai ở đâu (hết hạn, sai chữ ký, tài khoản bị khoá) để không giúp kẻ tấn công.'),

        h('6. AuthService: nơi những chi tiết nhỏ quyết định độ an toàn'),
        file('step-04', 'src/main/java/com/acme/blog/auth/AuthService.java', { from: 'static final int MAX_PASSWORD_BYTES', to: 'public TokenResponse login' }),
        file('step-04', 'src/main/java/com/acme/blog/auth/AuthService.java', { from: 'public TokenResponse login', to: 'public void changePassword' }),
        h3('Mỗi dòng trong <code>login</code> có lý do'),
        ul([
          '<strong><code>matches()</code> được gọi đúng một lần, kể cả khi không có tài khoản</strong> (so với <code>dummyHash</code>). Nếu không, đăng nhập với email không tồn tại trả về sau vài mili-giây còn email có thật mất cả chục đến cả trăm mili-giây (thời gian băm bcrypt, tuỳ máy; tôi chưa đo con số cụ thể): kẻ tấn công đo thời gian là biết email nào tồn tại.',
          '<strong>Một thông điệp cho mọi thất bại</strong> (sai email, sai mật khẩu, tài khoản bị khoá): <code>"Email hoặc mật khẩu không đúng."</code>',
          '<strong>Kiểm tra giới hạn TRƯỚC khi băm</strong>: bị khoá thì trả 429 ngay, đỡ tốn CPU cho bcrypt.',
          '<strong>Đăng ký</strong>: <code>existsByEmail</code> chưa đủ khi hai request đến cùng lúc: chỉ mục unique mới là chốt chặn thật, nên ta bắt <code>DataIntegrityViolationException</code> và trả 409 thay vì 500. (Test song song ở bước 9 chứng minh.)',
          '<strong>72 byte, không phải 72 ký tự</strong>: "ế" chiếm 3 byte, 30 chữ "ế" là 90 byte. bcrypt chỉ dùng 72 byte đầu nên nhận mật khẩu dài hơn là đánh lừa người dùng về độ mạnh.',
        ]),
        file('step-04', 'src/main/java/com/acme/blog/security/LoginAttemptLimiter.java', { from: 'public synchronized void assertAllowed', to: 'public synchronized void recordSuccess' }),
        ul([
          'Giới hạn theo <strong>email</strong> (5 lần/15 phút) chặn đoán mật khẩu của một tài khoản; theo <strong>IP</strong> (gấp 4 lần) chặn password spraying (thử một mật khẩu trên rất nhiều email). Ngưỡng IP rộng hơn vì nhiều người có thể dùng chung IP.',
          '<code>Retry-After</code> được tính đúng: thời điểm lần sai cũ nhất ra khỏi cửa sổ.',
          '<strong>Giới hạn thật của lớp này</strong> (ADR-0007): trạng thái nằm trong bộ nhớ MỘT instance; nhiều instance thì mỗi cái đếm riêng. Production cần giới hạn thêm ở gateway hoặc kho dùng chung.',
        ]),

        h('7. Controller và DTO'),
        file('step-04', 'src/main/java/com/acme/blog/auth/RegisterRequest.java'),
        file('step-04', 'src/main/java/com/acme/blog/auth/MeController.java', { from: '@GetMapping', to: '@PostMapping("/password")' }),
        note('<code>/api/me</code> lấy danh tính từ <code>@AuthenticationPrincipal</code> (token đã xác thực), <strong>không bao giờ</strong> từ tham số đường dẫn. Đây là nguyên tắc nền tảng cho bước 5.'),

        h('8. Kiểm thử'),
        h3('Các tấn công vào token'),
        file('step-04', 'src/test/java/com/acme/blog/auth/AuthFlowTest.java', { from: 'void tamperedTokenIsRejected', to: 'void tokenOfADeletedUserStopsWorkingImmediately' }),
        h3('Vai trò đến từ CSDL, không từ token'),
        file('step-04', 'src/test/java/com/acme/blog/auth/AuthFlowTest.java', { from: 'void roleChangesTakeEffectImmediately', to: '    // ───────────────────────── đổi mật khẩu' }),
        p('Cùng một token cũ (claim <code>roles</code> vẫn ghi <code>USER</code>) nhưng sau khi vai trò trong CSDL đổi thành ADMIN, request qua được cổng quyền (404 vì endpoint chưa tồn tại, không phải 403). Đó là bằng chứng server không tin claim trong token.'),
        h3('Chống đoán mật khẩu'),
        file('step-04', 'src/test/java/com/acme/blog/auth/AuthFlowTest.java', { from: 'void loginFailuresAreIndistinguishable', to: '    // ───────────────────────── token' }),
        file('step-04', 'src/test/java/com/acme/blog/security/LoginAttemptLimiterTest.java', { from: 'void memoryIsBoundedEvenIfAnAttackerTriesMillionsOfEmails', to: '        assertThat(limiter.trackedKeys())' }),
        p('Thời gian trong test được điều khiển bằng <code>MutableClock</code> (tua đồng hồ giả) thay vì <code>Thread.sleep</code>: test cửa sổ 15 phút chạy trong mili giây và không bao giờ chập chờn.'),
        file('step-04', 'src/test/java/com/acme/blog/support/MutableClock.java', { from: 'public final class MutableClock', to: '    @Override' }),

        h('9. Chạy ứng dụng thật qua HTTP'),
        p('MockMvc không chứng minh được mọi thứ (Tomcat thật, bộ lọc thật, mã hoá ký tự thật). Tôi chạy <code>DevApplication</code> trên cổng 8095 và gọi bằng <code>curl</code>. Kết quả thật:'),
        code(J`
== /api/me khi chưa đăng nhập -> 401 problem+json
HTTP/1.1 401
WWW-Authenticate: Bearer
Content-Type: application/problem+json
{"detail":"Cần đăng nhập hợp lệ để thực hiện thao tác này.","status":401,"title":"Unauthorized",
 "type":"urn:blog-api:problem:unauthorized","code":"unauthorized"}

== đăng ký trùng (khác hoa/thường) -> 409
{"detail":"Email này đã được đăng ký.","status":409,"title":"Conflict",
 "type":"urn:blog-api:problem:email-already-registered","code":"email-already-registered"}

== nội dung (payload) của token: KHÔNG chứa mật khẩu hay email
{"iss":"blog-api","sub":"5b312cdd-0bf8-4368-89b8-e5abf54332a8","exp":1796711835,
 "iat":1796710035,"jti":"5f3e739c-3f70-466e-962f-22d57df07c83","roles":["USER"]}

== /api/admin với token USER -> 403
{"detail":"Bạn không có quyền thực hiện thao tác này.","status":403,"title":"Forbidden",
 "type":"urn:blog-api:problem:forbidden","code":"forbidden"}
`, { lang: 'text', title: 'Đầu ra thật của curl (rút gọn)' }),
        warn('<strong>Token JWT chỉ được ký, không được mã hoá.</strong> Ai cầm token đều đọc được payload (<code>base64</code>). Vì vậy payload không được chứa mật khẩu, email hay bí mật nào, và ta chỉ đặt <code>sub</code>, <code>roles</code>, <code>iss</code>, thời gian và <code>jti</code>.'),

        h('10. Chuyện đã xảy ra khi tôi làm bước này'),
        p('Đây là những lỗi <strong>thật</strong>, theo thứ tự tôi gặp. Bảng này đáng giá hơn mọi lời khuyên chung chung.'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['Ứng dụng không khởi động: <code>No default constructor found</code> cho <code>LoginAttemptLimiter</code>', 'Lớp có <strong>hai constructor</strong> và không cái nào được đánh dấu: Spring không biết chọn cái nào và báo lỗi rất khó hiểu', 'Đánh dấu constructor Spring phải dùng bằng <code>@Autowired</code>'],
          ['<code>@WebMvcTest</code> hỏng: <code>No qualifying bean of type UserRepository</code>', '<code>@WebMvcTest</code> tự nạp mọi bean kiểu <code>Converter</code>; bộ chuyển đổi JWT của ta là <code>@Component</code> kiểu đó, kéo theo <code>UserRepository</code> mà lát cắt web không có', 'Không đăng ký nó thành bean: <code>SecurityConfig</code> tự <code>new</code> nó'],
          ['Test đăng ký trả 400 thay vì 201', 'Tôi gửi email có khoảng trắng đầu/cuối; <code>@Email</code> (đúng đắn) từ chối trước khi chuẩn hoá', 'Test sai chứ không phải mã: client không được gửi khoảng trắng'],
          ['Test claim lỗi: <code>Unable to convert claim iss to URL</code>', '<code>Jwt.getIssuer()</code> trả <code>URL</code>, mà issuer của ta là <code>"blog-api"</code> (không phải URL)', 'Đọc <code>getClaimAsString("iss")</code>'],
          ['Chạy thật: đường dẫn không tồn tại trả <code>"No static resource api/khong-co."</code>; 415 trả tiếng Anh, thiếu <code>code</code>', 'Các lỗi chuẩn của Spring MVC đi theo khuôn mặc định, lệch hợp đồng và lộ khái niệm nội bộ. <strong>MockMvc không bắt được vì test chỉ kiểm tra những gì ta nghĩ tới</strong>', 'Ghi đè <code>handleNoResourceFoundException</code>, <code>handleHttpRequestMethodNotSupported</code>, <code>handleHttpMediaTypeNotSupported</code>, <code>handleHttpMediaTypeNotAcceptable</code>; thêm test'],
          ['Chạy thật: tên "Nguyễn" thành <code>Nguy?n</code>', 'Dòng lệnh Windows làm hỏng tiếng Việt khi truyền tham số cho <code>curl -d</code> (ứng dụng nhận đúng thứ đã bị hỏng; test MockMvc dùng UTF-8 chuẩn nên qua)', 'Đặt JSON vào tệp UTF-8 và dùng <code>--data-binary @tep.json</code>'],
          ['Sau khi dừng ứng dụng thật, còn 6 tiến trình <code>postgres.exe</code> mồ côi', 'Tôi dừng cứng JVM nên shutdown hook không chạy', 'Dừng bằng Ctrl+C. Nếu đã lỡ, dọn đúng các tiến trình chạy từ thư mục <code>Temp\\embedded-pg</code>'],
        ]),

        h('11. Điểm kiểm tra'),
        ul([
          '65 test xanh; tag <code>step-04</code>.',
          'Chạy <code>DevApplication</code>, đăng ký, đăng nhập, gọi <code>/api/me</code> bằng <code>curl</code>, và giải mã payload của token.',
          'Giải thích được: vì sao <code>matches()</code> luôn được gọi dù không có tài khoản; vì sao bộ chuyển đổi đọc người dùng từ CSDL; vì sao cần handler riêng cho <code>AccessDeniedException</code>.',
        ]),
      ],
      summary: [
        'Cấu hình có kiểm tra khi khởi động (khoá JWT ≥ 32 byte, không mặc định); HS256 chỉ một thuật toán; kiểm tra hạn và issuer.',
        'Chống dò email: thông điệp chung + luôn băm một lần. Chống brute force: giới hạn theo email và IP, LRU có trần. Chống leo thang: DTO không có <code>role</code>.',
        'Quyền lấy từ CSDL mỗi request (khoá tài khoản và đổi vai trò có hiệu lực ngay), đổi lại một truy vấn theo khoá chính.',
        'Lỗi 401/403 ở tầng filter đi qua <code>HandlerExceptionResolver</code> vào cùng hợp đồng Problem Details; bắt buộc có handler riêng cho <code>AccessDeniedException</code>.',
        'Chạy ứng dụng thật phát hiện những lệch lạc mà MockMvc không thấy (lỗi chuẩn của MVC, mã hoá tiếng Việt).',
      ],
      exercises: [
        { title: 'Dựng bước 4 từ đầu', desc: 'Tự viết <code>AppProperties</code>, <code>JwtConfig</code>, <code>JwtService</code>, <code>SecurityConfig</code>, <code>AuthService</code> và các controller. Chỉ mở tag <code>step-04</code> khi kẹt. Viết test cho từng tấn công ở bảng mục 1 <em>trước</em> khi viết phần phòng thủ.', hint: 'Test "alg:none" cần tự ghép chuỗi Base64URL; gợi ý nằm ở <code>AuthFlowTest</code>.' },
        { title: 'Chứng minh chống đo thời gian', desc: 'Đo thời gian phản hồi của 50 lần đăng nhập với email KHÔNG tồn tại và 50 lần với email tồn tại nhưng sai mật khẩu. Sau đó cố ý xoá <code>dummyHash</code> và đo lại. Báo cáo sự khác biệt.', hint: 'bcrypt cố ý chậm (cỡ chục đến trăm mili-giây tuỳ máy); sự chênh lệch giữa hai nhánh phải biến mất khi có hash giả.' },
        { title: 'Thêm refresh token xoay vòng', desc: 'Thiết kế (chưa cần cài) refresh token: lưu băm phía server, xoay vòng mỗi lần dùng, phát hiện dùng lại. Liệt kê bảng dữ liệu, endpoint, và những tấn công nó chống/mở ra.', hint: 'Dùng lại token đã xoay vòng là dấu hiệu bị đánh cắp: nên thu hồi cả chuỗi.' },
        { title: 'Ghi ADR-0002 bằng lời của bạn', desc: 'Viết ADR cho quyết định "nạp người dùng từ CSDL mỗi request" gồm bối cảnh, quyết định, phương án đã cân nhắc, hệ quả. Nêu rõ khi nào bạn sẽ xem xét lại.', hint: 'Đối chiếu với ADR mẫu ở bước 11.' },
      ],
      quiz: [
        { q: 'Vì sao <code>login</code> luôn gọi <code>matches()</code> một lần kể cả khi email không tồn tại?', options: ['Cho code gọn', 'Để thời gian phản hồi không tiết lộ email có tồn tại hay không (bcrypt cố ý chậm)', 'Vì Spring yêu cầu', 'Để tăng độ trễ'], answer: 1, explain: 'Nếu bỏ qua băm cho email lạ, kẻ tấn công đo thời gian phản hồi để dò email.' },
        { q: 'Vì sao quyền (vai trò) lấy từ CSDL mỗi request thay vì từ claim <code>roles</code> trong token?', options: ['Claim không đọc được', 'Để khoá tài khoản và đổi vai trò có hiệu lực ngay thay vì chờ token hết hạn; đổi lại thêm một truy vấn theo khoá chính', 'Để token ngắn hơn', 'Vì JWT cấm claim vai trò'], answer: 1, explain: 'Đây là đánh đổi có chủ đích: tức thời và an toàn hơn, đổi bằng một truy vấn.' },
        { q: 'Nếu có <code>@ExceptionHandler(Exception.class)</code> mà thiếu handler cho <code>AccessDeniedException</code>, điều gì xảy ra với lỗi từ <code>@PreAuthorize</code>?', options: ['Trả 403 đúng', 'Bị handler chung nuốt và trả 500', 'Trả 404', 'Không có gì'], answer: 1, explain: 'Handler cụ thể hơn thắng; không có thì handler chung bắt mất, biến lỗi quyền thành 500.' },
        { q: 'Vì sao tắt CSRF là hợp lý trong API này?', options: ['Vì CSRF lỗi thời', 'CSRF nhắm vào xác thực bằng cookie trình duyệt tự gửi; API này dùng header Authorization và không có session/cookie xác thực', 'Vì Spring Security 7 bỏ CSRF', 'Để chạy nhanh hơn'], answer: 1, explain: 'Nếu bạn chuyển sang cookie để xác thực thì phải bật lại CSRF.' },
        { q: 'Vì sao từ chối mật khẩu dài hơn 72 BYTE (không phải ký tự)?', options: ['Để tiết kiệm bộ nhớ', 'bcrypt chỉ dùng 72 byte đầu; ký tự có dấu chiếm nhiều byte nên giới hạn ký tự không đủ', 'Vì JWT giới hạn', 'Không cần'], answer: 1, explain: 'Nhận mật khẩu dài hơn đánh lừa người dùng về độ mạnh thực tế.' },
      ],
    },

  });
})();
