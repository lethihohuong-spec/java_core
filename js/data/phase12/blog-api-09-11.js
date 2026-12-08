(function () {
  const { h, h3, p, ul, code, note, warn, table } = window.B;
  const { file, where } = window.BLOG;

  Object.assign(window.LESSONS, {

    /* ═════════════════════════ BƯỚC 9 ═════════════════════════ */
    '78-9': {
      time: '210 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Dựng MỘT bảng phân quyền duy nhất: mọi endpoint × 5 loại người dùng, mỗi ô là một mã trạng thái',
        'Chặn leo thang đặc quyền ở đăng ký và chứng minh không có API nào nâng quyền',
        'Chứng minh đăng ký trùng song song chỉ tạo đúng một tài khoản (không ai nhận 500)',
        'Giới hạn kích thước thân request (413) và hiểu giới hạn thật của cách làm này',
        'CORS mặc định đóng, chỉ mở đúng origin được cấu hình, không cho credentials',
      ],
      blocks: [
        where('step-09', 'Sau bước này: 293 test xanh (bảng quyền riêng đã là 135 ca).'),
        ...window.BLOG.handsOn('step-09'),

        h('1. Vì sao cần MỘT bảng thay vì rải rác?'),
        p('Đến bước 8 mỗi tính năng đã có test quyền riêng. Vấn đề: <strong>không ai nhìn được toàn cảnh</strong>. Lỗ hổng phân quyền thường không nằm ở một endpoint, mà ở chỗ <em>ta quên một ô trong ma trận</em> (endpoint mới thêm, vai trò mới thêm). Một bảng duy nhất biến việc đó thành thứ nhìn thấy được trong code review.'),
        table(['Cột (người gọi)', 'Là ai'], [
          ['<code>ANON</code>', 'Khách, không có token'],
          ['<code>AUTHOR</code>', 'Tác giả của bài và là người sở hữu mọi thứ trong kịch bản'],
          ['<code>STRANGER</code>', 'Người dùng đã đăng nhập nhưng không liên quan'],
          ['<code>COMMENTER</code>', 'Người viết bình luận (khác ở đúng một ô: xoá bình luận của chính họ)'],
          ['<code>ADMIN</code>', 'Quản trị viên'],
        ]),
        file('step-09', 'src/test/java/com/acme/blog/security/SecurityMatrixTest.java', { from: 'enum Actor', to: 'private static Row row(' }),
        file('step-09', 'src/test/java/com/acme/blog/security/SecurityMatrixTest.java', { from: '//  Quy ước mã', to: 'return rows.stream()' }),
        p('Đọc bảng bằng mắt, bạn đọc được <strong>chính sách bảo mật</strong> của cả hệ thống. Vài hàng đáng dừng lại:'),
        ul([
          '<code>GET /api/posts/{draft}</code>: khách và người lạ nhận <strong>404</strong>, tác giả và quản trị 200 (chính sách "nháp không tồn tại với người ngoài").',
          '<code>PUT /api/posts/{published}</code>: tác giả 200, người lạ <strong>403</strong>, <strong>quản trị cũng 403</strong>. Quản trị xem được nhưng không sửa được nội dung của người khác.',
          '<code>GET /api/posts/{draft}/comments</code>: <strong>404 cho tất cả, kể cả tác giả và admin</strong>. Ta đã chọn như vậy ở bước 7.',
          '<code>GET /api/duong-dan-khong-ton-tai</code>: khách nhận <strong>401</strong>, người đã đăng nhập mới nhận 404. Khách không biết được đường dẫn có tồn tại hay không.',
          '<code>GET /actuator/env</code>: <strong>404</strong> với mọi người. Endpoint nhạy cảm của Actuator không được phơi ra.',
        ]),
        h3('Người dùng được tạo không qua bcrypt'),
        file('step-09', 'src/test/java/com/acme/blog/security/SecurityMatrixTest.java', { from: 'private String tokenOf', to: '@ParameterizedTest' }),
        p('Người dùng và token được tạo thẳng bằng repository + <code>JwtService</code> (mật khẩu giả <code>{noop}…</code> không dùng để đăng nhập). Nếu mỗi ca phải đăng ký + đăng nhập qua bcrypt thì 135 ca mất hàng phút; cách này chạy trong vài giây. Mỗi ca bắt đầu từ <code>Db.reset</code>, nên các hàng <code>DELETE</code> không ảnh hưởng nhau.'),
        file('step-09', 'src/test/java/com/acme/blog/security/SecurityMatrixTest.java', { from: 'void everyEndpointEnforcesTheExpectedPermissionForEveryKindOfUser' }),
        note('<strong>27 hàng × 5 cột = 135 ca</strong> ở bước này. Bước 10 thêm một hàng (<code>/v3/api-docs</code>) nên tổng thành 28 × 5 = <strong>140</strong>. Mỗi endpoint mới <em>phải</em> thêm một hàng: đây là kỷ luật của đội, không phải của công cụ. Test không tự phát hiện endpoint bị quên (bài tập 2 gợi ý cách buộc điều đó).'),

        h('2. Chống leo thang đặc quyền'),
        file('step-09', 'src/test/java/com/acme/blog/security/HardeningTest.java', { from: 'void registrationCannotSelfAssignAnAdminRole', to: 'void manySimultaneousRegistrations' }),
        p('Kẻ tấn công gửi thêm <code>"role":"ADMIN"</code>, <code>"enabled":false</code>, <code>"id":…</code> vào đăng ký. Kết quả: 201, vai trò vẫn là <code>USER</code>, <code>enabled</code> vẫn <code>true</code>. Lý do không phải là "ta lọc các trường đó" mà là <strong><code>RegisterRequest</code> không có những trường đó</strong> (bước 4): Jackson bỏ qua phần thừa. Test này canh để không ai vô tình thêm trường vào DTO.'),
        p('Test kế tiếp thử ba đường dẫn "tự nâng quyền" có thể có và mong đợi 403/404/405. <em>Giới hạn thật</em>: nó chỉ chứng minh ba đường dẫn đó không tồn tại, không chứng minh "không có đường nào" (lời khẳng định đó đến từ việc đọc toàn bộ bảng endpoint). Quản trị viên đầu tiên được tạo ngoài API (SQL hoặc công cụ vận hành).'),

        h('3. Đăng ký trùng song song'),
        file('step-09', 'src/test/java/com/acme/blog/security/HardeningTest.java', { from: 'void manySimultaneousRegistrationsOfTheSameEmail', to: '// ─────' }),
        p('Tám luồng ảo (virtual thread) đăng ký cùng một email, được thả cùng lúc bằng <code>CountDownLatch</code>. Kết quả bắt buộc: <strong>đúng một 201, bảy 409, không có 500</strong>, và đúng một dòng trong CSDL. Hai nửa của phòng thủ: bước kiểm tra "email đã tồn tại" cho thông báo thân thiện, còn chỉ mục unique ở CSDL (bước 2) là chốt chặn cho cuộc đua mà bước kiểm tra không thấy; <code>GlobalExceptionHandler</code> (bước 3) dịch vi phạm unique thành 409.'),

        h('4. Giới hạn kích thước thân request'),
        file('step-09', 'src/main/java/com/acme/blog/web/RequestSizeLimitFilter.java', { from: 'protected void doFilterInternal' }),
        ul([
          'Mặc định 1 MB, cấu hình qua <code>app.limits.max-body-bytes</code>, tối thiểu 1024 (<code>@Min</code>, sai thì ứng dụng không khởi động).',
          'Chạy <strong>trước</strong> Spring Security: một request khổng lồ từ người chưa đăng nhập vẫn bị chặn rẻ. Trả <strong>413</strong> đúng khuôn Problem Details bằng cách giao cho <code>HandlerExceptionResolver</code>, tức đi qua cùng <code>GlobalExceptionHandler</code> như mọi lỗi khác.',
          'Mã dùng <code>HttpStatus.CONTENT_TOO_LARGE</code>: tên theo RFC 9110 cho 413.',
        ]),
        warn('<strong>Giới hạn thật của lớp này</strong> (cũng ghi ngay trong Javadoc của lớp): nó chỉ nhìn header <code>Content-Length</code> được <em>khai báo</em>. Request <code>Transfer-Encoding: chunked</code> không khai báo độ dài sẽ lọt qua. Giới hạn chính phải đặt ở reverse proxy/ingress (ví dụ <code>client_max_body_size</code> của nginx); bộ lọc này là lớp thứ hai và cho phản hồi 413 đúng khuôn. <em>Tôi chưa viết test cho trường hợp chunked.</em>'),
        file('step-09', 'src/test/java/com/acme/blog/security/HardeningTest.java', { from: 'void anOversizedBodyIsRejectedWith413', to: 'void aBodyJustUnderTheLimit' }),

        h('5. CORS: mặc định đóng'),
        p('<code>CORS_ALLOWED_ORIGINS</code> mặc định rỗng nghĩa là <strong>không origin nào</strong> được gọi API từ trình duyệt. Chỉ khi cấu hình tường minh một origin thì origin đó mới được; credentials không bao giờ được phép (API dùng header <code>Authorization</code>, không dùng cookie nên không có lý do cho phép).'),
        file('step-09', 'src/test/java/com/acme/blog/security/CorsAllowedOriginTest.java', { from: 'void theConfiguredOriginIsAllowedAndOthersAreNot', to: 'void methodsOutsideTheAllowList' }),
        p('Hai test còn lại trong cùng lớp khẳng định: mặc định không origin nào được phép (preflight 403, không có <code>Access-Control-Allow-Origin</code>), và <code>PATCH</code> bị từ chối ngay cả với origin hợp lệ vì ngoài danh sách phương thức cho phép. Nhớ rằng CORS là cơ chế của <em>trình duyệt</em>: <code>curl</code> vẫn gọi được. Nó bảo vệ người dùng, không bảo vệ máy chủ.'),

        h('6. Hành vi đáng ghi nhớ'),
        file('step-09', 'src/test/java/com/acme/blog/security/HardeningTest.java', { from: 'void anInvalidTokenIsRejectedEvenOnAPublicEndpoint' }),
        p('Endpoint công khai chấp nhận <em>không có token</em>, nhưng một token <em>sai</em> bị 401 thay vì bị coi là khách. Cách này cho client biết token của họ hỏng để đăng nhập lại, thay vì âm thầm bị đối xử như người lạ. Tách "không có thông tin" khỏi "có thông tin sai".'),

        h('7. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['Bảng quyền: <strong>1/135 ca đỏ</strong>, mong đợi 200 nhưng nhận <strong>412</strong>', 'Hàng <code>PUT</code> bài đã đăng gửi <code>If-Match: "0"</code>, nhưng bài đã được công khai nên phiên bản là <strong>1</strong> (công khai cũng tăng version, xem bước 5)', 'Đổi hàng thành <code>"1"</code> kèm chú thích "tạo = 0, công khai = 1". Bảng đã làm đúng việc: bắt được một giả định sai của chính tôi'],
          ['Sau khi thêm <code>RequestSizeLimitFilter</code>, test <code>ProblemDetailsTest</code> (<code>@WebMvcTest</code>) không khởi động: <code>No qualifying bean of type AppProperties</code>', '<code>@WebMvcTest</code> tự nạp mọi bean <code>Filter</code>; bộ lọc mới cần <code>AppProperties</code> mà lát cắt web <strong>không</strong> nạp', 'Thêm <code>@EnableConfigurationProperties(AppProperties.class)</code> cho lớp test đó (dòng bên dưới)'],
        ]),
        file('step-09', 'src/test/java/com/acme/blog/web/ProblemDetailsTest.java', { from: '@EnableConfigurationProperties(AppProperties.class)', to: 'class ProblemDetailsTest' }),
        p('Bài học chung: <strong>thêm một <code>Filter</code>/<code>Converter</code> vào ứng dụng là thay đổi cả các lát cắt <code>@WebMvcTest</code></strong>, không chỉ test tích hợp.'),

        h('8. Điểm kiểm tra'),
        ul([
          '293 test xanh; tag <code>step-09</code>.',
          'Bạn thêm một endpoint giả vào code, <em>không</em> thêm hàng vào bảng, và nhận ra rằng test vẫn xanh (đó là lý do bài tập 2).',
          'Bạn nói được vì sao giới hạn 413 ở ứng dụng chưa đủ và cần cả proxy.',
        ]),
      ],
      summary: [
        'Một bảng endpoint × 5 người dùng × mã trạng thái là chính sách bảo mật đọc được và là test hồi quy quan trọng nhất.',
        'Chống leo thang đặc quyền bằng DTO không có trường nhạy cảm; admin đầu tiên tạo ngoài API.',
        'Đăng ký song song: chỉ mục unique + dịch lỗi thành 409; test chứng minh đúng một tài khoản, không 500.',
        '413 theo Content-Length khai báo là lớp thứ hai; chunked lọt qua nên phải đặt giới hạn ở proxy. CORS mặc định đóng, không credentials.',
      ],
      exercises: [
        { title: 'Dựng bảng quyền cho dự án của bạn', desc: 'Viết bảng endpoint × vai trò TRƯỚC khi viết controller. Điền kỳ vọng bằng tay, rồi để test dẫn dắt việc cấu hình bảo mật.', hint: 'Bắt đầu bằng cột ANON: mọi thứ 401 trừ các endpoint công khai.' },
        { title: 'Buộc không được quên hàng', desc: 'Viết test duyệt <code>RequestMappingHandlerMapping</code> lấy mọi cặp (phương thức, đường dẫn) của API và khẳng định mỗi cặp đều có mặt trong bảng. Thêm một endpoint giả để thấy nó đỏ.', hint: 'Cần chuẩn hoá <code>{id}</code> sang các mẫu trong bảng.' },
        { title: 'Test chunked', desc: 'Viết test gửi thân lớn bằng <code>Transfer-Encoding: chunked</code> và quan sát hành vi. Bộ lọc xử lý được không? Nếu không, bạn đặt giới hạn thật ở đâu (Tomcat, proxy)?', hint: 'Thử <code>server.tomcat.max-swallow-size</code> và <code>spring.servlet.multipart.max-request-size</code> (chỉ cho multipart).' },
        { title: 'Thêm vai trò MODERATOR', desc: 'Thêm vai trò chỉ xoá được bình luận (không xoá bài). Cập nhật bảng quyền TRƯỚC, nhìn các hàng đỏ, rồi sửa code cho đến khi xanh.', hint: 'Cần một cột mới và migration cho ràng buộc <code>CHECK</code> của role (V3).' },
      ],
      quiz: [
        { q: 'Vì sao dùng một bảng quyền duy nhất thay vì test rải rác?', options: ['Cho ngắn', 'Để nhìn được toàn cảnh chính sách và thấy ngay ô nào bị bỏ sót hoặc bị thay đổi vô tình', 'Vì JUnit bắt buộc', 'Để chạy nhanh hơn'], answer: 1, explain: 'Lỗ hổng phân quyền thường là một ô bị quên; bảng làm các ô trống hiện ra.' },
        { q: 'Đăng ký có <code>"role":"ADMIN"</code> vẫn ra <code>USER</code> vì sao?', options: ['Server lọc chuỗi ADMIN', 'DTO đăng ký không có trường role nên Jackson bỏ qua phần thừa', 'CSDL từ chối', 'Do CORS'], answer: 1, explain: 'Không có trường thì không có gì để gán: phòng thủ bằng thiết kế kiểu dữ liệu.' },
        { q: 'Giới hạn nào của <code>RequestSizeLimitFilter</code> cần biết?', options: ['Chậm', 'Chỉ nhìn Content-Length được khai báo; request chunked lọt qua nên phải có giới hạn ở proxy', 'Chỉ chạy ở test', 'Không trả được Problem Details'], answer: 1, explain: 'Lớp phòng thủ thứ hai, không phải duy nhất.' },
        { q: 'Vì sao thêm một <code>Filter</code> làm vỡ test <code>@WebMvcTest</code>?', options: ['Lỗi của JUnit', '@WebMvcTest tự nạp các bean Filter; nếu Filter cần bean mà lát cắt không nạp thì không khởi động', 'Filter không dùng được trong test', 'Do Maven'], answer: 1, explain: 'Cung cấp phụ thuộc thiếu (ở đây bằng @EnableConfigurationProperties) hoặc dùng @MockitoBean.' },
        { q: 'CORS bảo vệ điều gì?', options: ['Máy chủ khỏi mọi truy cập trái phép', 'Người dùng trình duyệt khỏi việc một trang lạ dùng phiên của họ gọi API; curl vẫn gọi được', 'Cơ sở dữ liệu', 'Mật khẩu'], answer: 1, explain: 'CORS là chính sách của trình duyệt, không phải kiểm soát truy cập ở máy chủ.' },
      ],
    },

    /* ═════════════════════════ BƯỚC 10 ═════════════════════════ */
    '78-10': {
      time: '210 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Sinh tài liệu OpenAPI từ code và COMMIT nó như một hợp đồng bị test canh',
        'Gán mã tương quan (X-Request-Id) an toàn cho mọi request: có trong log, header và thân lỗi',
        'Cấu hình theo môi trường: profile <code>prod</code> tắt tài liệu, log JSON, trang lỗi không lộ thông điệp',
        'Ghi log sự kiện bảo mật mà không rò dữ liệu cá nhân (che email)',
        'CHẠY ứng dụng thật với profile prod và kiểm tra bằng curl',
      ],
      blocks: [
        where('step-10', 'Sau bước này: 313 test xanh.'),
        ...window.BLOG.handsOn('step-10'),

        h('1. Ba câu hỏi vận hành'),
        table(['Câu hỏi của người dùng/đội vận hành', 'Câu trả lời trong bước này'], [
          ['"API này nhận gì, trả gì?"', 'OpenAPI sinh từ code, được commit, được test canh'],
          ['"Request của tôi lúc 14:03 bị lỗi, tìm ở đâu?"', 'Mã tương quan: người dùng đọc mã trong thân lỗi, bạn tìm đúng mã đó trong log'],
          ['"Bản chạy thật khác bản dev thế nào?"', '<code>application-prod.yaml</code>: chỉ ghi đè điều khác biệt; bí mật vẫn từ biến môi trường'],
        ]),

        h('2. OpenAPI sinh từ code'),
        p('Phụ thuộc: <code>springdoc-openapi-starter-webmvc-ui</code> <strong>3.2.1</strong>. Dòng <strong>3.x</strong> dành cho Spring Boot 4 (Boot 3.x dùng 2.x). Dùng nhầm dòng là lỗi khởi động khó hiểu.'),
        file('step-10', 'src/main/java/com/acme/blog/config/OpenApiConfig.java', { from: '@OpenAPIDefinition', to: 'class OpenApiConfig' }),
        p('Hai việc làm cho tài liệu <em>thật sự hữu ích</em> thay vì chỉ có mặt: khai báo cách xác thực (nút <strong>Authorize</strong> trên giao diện hoạt động) và mô tả hình dạng <strong>lỗi</strong>. Nếu thiếu, tài liệu chỉ kể chuyện thành công:'),
        file('step-10', 'src/main/java/com/acme/blog/config/OpenApiConfig.java', { from: 'ApiResponse error = new ApiResponse()', to: '// URL tương đối' }),
        p('Phản hồi <code>default</code> trỏ vào schema <code>Problem</code> được gắn cho <em>mọi</em> thao tác tự động, nên tác giả controller không cần nhớ. Máy chủ khai báo là URL tương đối <code>/</code>: tệp hợp đồng không phụ thuộc vào máy nào sinh ra nó.'),

        h3('Hợp đồng là một TỆP ĐƯỢC COMMIT'),
        file('step-10', 'src/test/java/com/acme/blog/web/OpenApiContractTest.java', { from: 'void theCommittedOpenApiFileMatchesTheCode', to: 'void theSpecDeclaresBearer' }),
        p('Test sinh tài liệu từ ứng dụng đang chạy và so sánh <strong>từng ký tự</strong> với <code>docs/openapi.yaml</code>. Lợi ích: mọi thay đổi API (kể cả vô tình, như đổi tên một trường DTO) thành <strong>một dòng diff nhìn thấy trong pull request</strong>. Đổi có chủ đích thì chạy lại với <code>-Dopenapi.update=true</code> và commit tệp mới cùng thay đổi code. Điều kiện để so sánh ổn định: <code>springdoc.writer-with-order-by-keys: true</code>.'),
        file('step-10', 'src/main/resources/application.yaml', { from: 'logging:' }),
        file('step-10', 'src/test/java/com/acme/blog/web/OpenApiContractTest.java', { from: 'void protectedOperationsAreMarkedAsSecured', to: 'void theContractContainsOnlyTheRealApi' }),
        note('<strong>Giới hạn thật</strong>: hợp đồng sinh từ code chỉ phản ánh code. Nó không phản ánh <em>ý định</em>. Cách làm "thiết kế hợp đồng trước (contract-first)" là hướng ngược lại; dự án chọn code-first cho đơn giản. Bước 11 có ADR-0008 ghi quyết định này. Spectral (bộ kiểm tra chất lượng hợp đồng) được nhắc ở bài tổng quan; <strong>tôi chưa chạy nó vì không có quyền chạy công cụ tải về</strong>.'),

        h('3. Mã tương quan: X-Request-Id'),
        file('step-10', 'src/main/java/com/acme/blog/web/RequestIdFilter.java', { from: 'static final String HEADER' }),
        ul([
          '<strong>Chống chèn log (log forging)</strong>: mã do client gửi chỉ được nhận nếu khớp <code>[A-Za-z0-9_-]{1,64}</code>. Ngược lại bị bỏ và tự sinh UUID. Nếu không, client gửi <code>abc\\nINFO admin da dang nhap</code> và làm giả một dòng log.',
          '<strong><code>MDC.remove</code> trong <code>finally</code></strong>: luồng của Tomcat được tái sử dụng; quên dọn thì mã của request này rò sang request sau.',
          'Mã đi vào ba nơi: header phản hồi, thân lỗi Problem Details (<code>requestId</code>), và mọi dòng log (<code>%X{requestId}</code>).',
          '<code>RequestSizeLimitFilter</code> được đẩy xuống <code>HIGHEST_PRECEDENCE + 1</code> để lỗi 413 cũng mang mã tương quan.',
        ]),
        file('step-10', 'src/test/java/com/acme/blog/web/RequestIdTest.java', { from: 'void aRequestIdThatCouldForgeLogLinesIsReplaced', to: 'void anOverlongRequestId' }),
        file('step-10', 'src/test/java/com/acme/blog/web/RequestIdTest.java', { from: 'void theRequestIdAlsoAppearsOnRejectionsMadeBeforeAnyControllerRuns' }),

        h('4. Log sự kiện bảo mật, che dữ liệu cá nhân'),
        file('step-10', 'src/main/java/com/acme/blog/security/Redact.java', { from: 'public static String email' }),
        p('Log sống lâu, được chép sang nhiều hệ thống và nhiều người đọc được: không nên chứa email đầy đủ. <code>n***@example.com</code> vẫn đủ để người vận hành nhận ra "cùng một tài khoản" khi lần theo sự cố. Hai sự kiện được ghi: đăng nhập thất bại (<code>AuthService</code>) và đăng nhập bị khoá tạm (<code>LoginAttemptLimiter</code>), cả hai kèm mã tương quan qua MDC.'),
        note('Thận trọng: cách che này <strong>vẫn để lộ chữ cái đầu và tên miền</strong>. Với yêu cầu tuân thủ nghiêm (GDPR…) bạn có thể cần băm có muối hoặc không ghi gì cả. Đây là điểm cân bằng giữa truy vết và riêng tư, và là một quyết định của đội, không phải đáp án duy nhất.'),

        h('5. Cấu hình theo môi trường'),
        file('step-10', 'src/main/resources/application-prod.yaml'),
        ul([
          'Tài liệu API <strong>tắt</strong> ở production trừ khi bạn chủ động bật.',
          'Log <strong>ECS</strong>: mỗi bản ghi là một dòng JSON, máy (Loki/ELK) đọc được; hỗ trợ có sẵn của Spring Boot, không cần thư viện thêm.',
          '<code>server.error.include-message: never</code> v.v.: lớp bảo vệ <em>thứ hai</em> cho trang lỗi mặc định của Boot. Lớp thứ nhất là <code>GlobalExceptionHandler</code> (bước 3).',
        ]),

        h('6. Chạy ứng dụng THẬT với profile prod'),
        p('Test tích hợp xanh chưa phải là bằng chứng ứng dụng khởi động được ở production. Tôi chạy bản đóng gói thật với <code>SPRING_PROFILES_ACTIVE=prod</code> trên cổng 8095 (tránh cổng 8080/8090 đang dùng) và kiểm tra bằng curl. Kết quả quan sát được:'),
        table(['Kiểm tra', 'Kết quả thực tế'], [
          ['<code>/v3/api-docs</code> và <code>/swagger-ui</code> ở prod', '<strong>404</strong> cả hai (đã tắt)'],
          ['<code>/actuator/health</code>', '<code>{"groups":["liveness","readiness"],"status":"UP"}</code>'],
          ['Gọi <code>/api/me</code> không token với <code>X-Request-Id: tra-cuu-prod-001</code>', '401; header phản hồi trả lại đúng mã; thân lỗi có <code>"requestId":"tra-cuu-prod-001"</code>'],
          ['Đăng ký và tạo bài có tiếng Việt (gửi qua tệp UTF-8)', '201; <code>ETag: "0"</code>; <code>"title":"Bài viết đầu tiên"</code> nguyên vẹn'],
          ['Đăng nhập sai kèm mã <code>dang-nhap-sai-777</code>', '401, và có đúng một dòng log JSON mang mã đó (bên dưới)'],
        ]),
        code('{"@timestamp":"2026-12-08T06:44:54.482156800Z","log":{"level":"WARN","logger":"com.acme.blog.auth.AuthService"},"process":{"pid":38796,"thread":{"name":"http-nio-8095-exec-1"}},"service":{"name":"blog-api"},"message":"Đăng nhập thất bại: email=n***@example.com ip=0:0:0:0:0:0:0:1","requestId":"dang-nhap-sai-777","ecs":{"version":"8.11"}}', { lang: 'json', title: 'Dòng log thật từ lần chạy prod (đã che email)' }),
        warn('<strong>Đừng nói quá phần này.</strong> Lần chạy prod này <em>không</em> kiểm chứng được hai điều vẫn chỉ được chứng minh bằng test đơn vị: (1) mã tương quan chứa xuống dòng bị thay (test <code>RequestIdTest</code>) và (2) lỗi 500 không lộ chi tiết (<code>ProblemDetailsTest</code>). Phép thử "gọi <code>/error</code> của Boot" của tôi trả 401 vì đường dẫn đó cần xác thực, nên <strong>không phải bằng chứng</strong> về 500.'),

        h('7. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['Tiếng Việt trong YAML/JSON thành "Ã¡»…" (mojibake) trong test', 'MockMvc đọc phản hồi theo ISO-8859-1 nếu kiểu nội dung không khai báo charset (endpoint YAML của springdoc)', '<code>Api.body()</code> giải mã byte thô bằng UTF-8 tường minh; có test <code>vietnameseTextSurvivesTheRoundTripIntactNoMojibake</code>'],
          ['Lỗi biên dịch <code>unreported exception UnsupportedEncodingException</code> ở <code>Api.java</code>', 'Dùng <code>getContentAsString(Charset)</code> ném ngoại lệ kiểm tra', 'Đổi sang <code>new String(getContentAsByteArray(), UTF_8)</code>'],
          ['Hợp đồng có thể lọt endpoint của controller giả dùng cho test', 'Controller giả là bean thường nên springdoc quét thấy', 'Đổi sang <code>@TestComponent</code>; test <code>theContractContainsOnlyTheRealApi…</code> khẳng định mọi đường dẫn đều bắt đầu <code>/api/</code>'],
          ['Tìm mã tương quan <code>tao-bai-001</code> trong log JSON: <strong>không thấy dòng nào</strong>', 'Tôi suy ra: request thành công không sinh dòng log ứng dụng nào để mang mã (chưa đo thêm)', 'Thêm log sự kiện bảo mật (mục 4) và kiểm tra lại bằng đăng nhập sai: thấy dòng ở mục 6'],
          ['<code>servers</code> trong hợp đồng là URL tuyệt đối theo request đã sinh ra tài liệu', 'springdoc suy ra URL từ chính request nên tệp commit phụ thuộc nơi sinh', 'Ghi đè thành URL tương đối <code>/</code> trong <code>OpenApiConfig</code> (có test)'],
        ]),

        h('8. Điểm kiểm tra'),
        ul([
          '313 test xanh; tag <code>step-10</code>.',
          'Bạn đổi tên một trường DTO và thấy <code>OpenApiContractTest</code> đỏ kèm hướng dẫn cách cập nhật.',
          'Bạn chạy ứng dụng với profile prod và thấy <code>/v3/api-docs</code> trả 404.',
        ]),
      ],
      summary: [
        'OpenAPI sinh từ code, được commit và test canh: mọi thay đổi API thành một dòng diff trong PR. Schema <code>Problem</code> gắn vào mọi thao tác.',
        '<code>X-Request-Id</code>: chỉ nhận mã an toàn (chống log forging), đặt vào MDC và dọn trong finally, trả về qua header, thân lỗi và log.',
        'Profile prod: tắt tài liệu, log ECS một dòng JSON, trang lỗi không lộ thông điệp; bí mật vẫn từ biến môi trường.',
        'Chạy thật bằng curl là bằng chứng khác với test xanh, nhưng cũng phải nói rõ nó KHÔNG chứng minh những gì.',
      ],
      exercises: [
        { title: 'Dựng bước 10 từ đầu', desc: 'Thêm springdoc 3.x, viết <code>OpenApiContractTest</code>, sinh <code>docs/openapi.yaml</code> lần đầu, rồi cố ý đổi tên một trường để thấy test đỏ.', hint: 'Dùng <code>-Dopenapi.update=true</code> (PowerShell: đặt tham số trong dấu nháy).' },
        { title: 'Chạy Spectral', desc: 'Chạy một bộ kiểm tra hợp đồng (Spectral hoặc Redocly) trên <code>docs/openapi.yaml</code> và xử lý các cảnh báo. Quy tắc nào hợp lý, quy tắc nào bạn tắt và vì sao?', hint: 'Trong bài này tôi không chạy được; đây là phần bạn tự kiểm chứng.' },
        { title: 'Log tương quan cho request bình thường', desc: 'Thêm một dòng log truy cập (access log) mang <code>requestId</code>, phương thức, đường dẫn, mã trạng thái và thời gian xử lý, không kèm query string chứa dữ liệu nhạy cảm.', hint: 'Cân nhắc ghi ở <code>RequestIdFilter</code> sau <code>chain.doFilter</code>; chú ý không log token.' },
        { title: 'Che dữ liệu mạnh hơn', desc: 'Đổi <code>Redact.email</code> sang băm SHA-256 có muối. Hệ quả cho việc điều tra sự cố là gì?', hint: 'Cùng email luôn cho cùng giá trị băm (nối được các sự kiện) nhưng không đọc được.' },
      ],
      quiz: [
        { q: 'Vì sao <code>docs/openapi.yaml</code> được commit và test so sánh với bản sinh ra?', options: ['Cho đẹp', 'Mọi thay đổi API thành một dòng diff nhìn thấy trong pull request thay vì lặng lẽ đổi hợp đồng của client', 'Springdoc bắt buộc', 'Để tăng tốc khởi động'], answer: 1, explain: 'Hợp đồng là thứ client phụ thuộc vào; thay đổi phải có chủ đích và có người xem.' },
        { q: 'Vì sao <code>X-Request-Id</code> do client gửi phải được kiểm tra?', options: ['Cho ngắn', 'Nếu chứa xuống dòng, kẻ tấn công làm giả dòng log (log forging)', 'Vì HTTP bắt buộc', 'Để tiết kiệm bộ nhớ'], answer: 1, explain: 'Chỉ nhận ký tự an toàn và độ dài giới hạn; ngược lại sinh mã mới.' },
        { q: 'Vì sao <code>MDC.remove</code> nằm trong <code>finally</code>?', options: ['Cho đẹp', 'Luồng được tái sử dụng; không dọn thì mã của request này rò sang request khác', 'Vì Java yêu cầu', 'Để tăng tốc'], answer: 1, explain: 'MDC gắn với luồng, không gắn với request.' },
        { q: 'Lần chạy prod bằng curl KHÔNG chứng minh điều nào?', options: ['Tài liệu API đã tắt', 'Health là UP', 'Lỗi 500 không lộ chi tiết (phép thử của tôi trả 401, không phải 500)', 'Mã tương quan được trả về'], answer: 2, explain: 'Phải nói rõ phép thử nào chứng minh điều gì, và điều nào chỉ có test đơn vị lo.' },
        { q: 'springdoc 3.x dành cho phiên bản Spring Boot nào?', options: ['Boot 2', 'Boot 3', 'Boot 4', 'Mọi phiên bản'], answer: 2, explain: 'Dòng 3.x của springdoc là dành cho Boot 4; Boot 3.x dùng dòng 2.x.' },
      ],
    },

    /* ═════════════════════════ BƯỚC 11 ═════════════════════════ */
    '78-11': {
      time: '240 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Đóng gói bằng Dockerfile đa tầng (layered jar), chạy không bằng root, ENTRYPOINT dạng mảng',
        'Viết Compose an toàn: bí mật bắt buộc từ .env, cổng chỉ 127.0.0.1, read-only, cap_drop ALL',
        'Dựng CI/CD tối thiểu quyền: ghim SHA, quét lỗ hổng TRƯỚC khi đẩy image, chứng nhận nguồn gốc',
        'Biến quy tắc an toàn của cấu hình giao hàng thành TEST, và canh bất biến của migration',
        'Nói thẳng điều đã và chưa được kiểm chứng (Docker/Actions chưa chạy được ở môi trường này)',
      ],
      blocks: [
        where('step-11', 'Sau bước này: 328 test xanh. Đây là bước kết thúc Dự án 1.'),
        ...window.BLOG.handsOn('step-11'),

        warn('<strong>Đọc trước: bước này có phần CHƯA ĐƯỢC CHẠY.</strong> Môi trường tôi làm không có Docker và không có GitHub. Vì vậy <code>docker build</code>, <code>docker compose up</code> và các workflow GitHub Actions <strong>chưa từng được chạy</strong>. Điều tôi đã làm là: viết theo tài liệu và mẫu chính thức, đối chiếu từng SHA của action với tag thật bằng <code>git ls-remote</code>, và viết test <em>phân tích tĩnh</em> cho các quy tắc an toàn. Test tĩnh chứng minh "cấu hình có những dòng cần có", <strong>không</strong> chứng minh "cấu hình chạy được". Hãy tự chạy các lệnh ở mục 8 trên máy bạn.'),

        h('1. Dockerfile đa tầng'),
        file('step-11', 'Dockerfile'),
        table(['Lựa chọn', 'Lý do'], [
          ['Layered jar (<code>extract --layers</code>)', 'Thư viện (~60 MB) ít đổi, code của bạn (vài trăm KB) hay đổi: sửa code chỉ build lại và đẩy lại lớp nhỏ'],
          ['Giai đoạn 2 chỉ có JRE', 'Không có Maven, JDK hay mã nguồn trong image chạy: bề mặt tấn công nhỏ hơn'],
          ['<code>USER 10001</code> (không phải root)', 'Nếu ứng dụng bị khai thác, kẻ tấn công không có root trong container'],
          ['<code>ENTRYPOINT ["java", …]</code> dạng mảng', 'JVM là PID 1 nên nhận SIGTERM và tắt êm; dạng chuỗi chạy qua shell, tín hiệu không tới JVM'],
          ['<code>-XX:MaxRAMPercentage=75</code>', 'Heap theo giới hạn bộ nhớ của container thay vì của máy chủ'],
        ]),
        note('<strong>Tôi chưa chạy <code>docker build</code>.</strong> Thẻ <code>25-cds</code> là thẻ theo phiên bản chính (không phải <code>:latest</code>) nhưng vẫn "trôi" khi bản vá ra. Muốn tái lập tuyệt đối, ghim theo digest (<code>@sha256:…</code>) và để Dependabot (đã bật cho Docker) đề xuất cập nhật. Test cấm <code>:latest</code> nhưng không bắt buộc digest.'),

        h('2. Compose: mặc định an toàn'),
        file('step-11', 'compose.yaml'),
        ul([
          '<strong><code>${DB_PASSWORD:?…}</code></strong>: thiếu biến thì Compose <em>dừng ngay</em> với thông báo rõ ràng, không chạy với mật khẩu rỗng. Không có giá trị mặc định cho bí mật.',
          '<strong>Cổng chỉ gắn <code>127.0.0.1</code></strong>: CSDL không bị phơi ra mạng LAN chỉ vì bạn quên.',
          '<strong><code>depends_on … service_healthy</code></strong>: chờ PostgreSQL <em>sẵn sàng</em>, không chỉ "container đã chạy". Nếu không, API khởi động trước, Flyway thất bại, và bạn mất thời gian tìm nguyên nhân sai.',
          '<strong><code>read_only</code> + <code>tmpfs: /tmp</code> + <code>cap_drop: ALL</code> + <code>no-new-privileges</code></strong>: ứng dụng không ghi được vào image, không có đặc quyền Linux nào, không leo quyền được. Kiểm tra sức khoẻ dùng <code>bash</code> + <code>/dev/tcp</code> vì image chỉ có JRE (không curl).',
        ]),
        file('step-11', '.env.example'),
        p('<code>.env.example</code> chỉ chứa <strong>chỗ giữ chỗ</strong> dạng <code>doi-thanh-…</code>; <code>.env</code> thật nằm trong <code>.gitignore</code> và <code>.dockerignore</code> (có test canh). Ví dụ trong tệp là mật khẩu để học: ngoài đời hãy sinh bằng <code>openssl rand</code>.'),

        h('3. CI: tối thiểu quyền, ghim SHA'),
        file('step-11', '.github/workflows/ci.yml'),
        ul([
          '<code>permissions: contents: read</code> ở mức workflow: mặc định không có quyền ghi.',
          '<strong>Ghim action theo SHA 40 ký tự</strong>, kèm chú thích <code># v7.0.1</code>: tag di động như <code>@v4</code> có thể bị trỏ sang mã khác nếu repo của action bị chiếm. Dependabot (bật cho <code>github-actions</code>) cập nhật SHA và chú thích.',
          '<code>persist-credentials: false</code> ở checkout: token không nằm lại trong <code>.git/config</code> cho các bước sau.',
          'Tên job <code>build-test</code> <strong>duy nhất trong cả repo</strong>: dùng làm "required status check" của ruleset, không bị mơ hồ.',
          '<code>concurrency</code> huỷ lượt chạy cũ khi có commit mới trên cùng nhánh.',
        ]),
        note('Các bài 66 và 82 minh hoạ bằng thẻ di động (<code>@v6</code>, <code>@v4</code>) cho dễ đọc. Dự án này dùng <strong>SHA của phiên bản mới hơn</strong> (checkout v7.0.1, setup-java v6.3.0, upload-artifact v7.0.2…), đã đối chiếu với tag thật bằng <code>git ls-remote</code> vào ngày viết. Nếu bạn đọc muộn, hãy dùng bản mới nhất mà Dependabot đề xuất.'),

        h('4. Phát hành: quét TRƯỚC khi đẩy'),
        file('step-11', '.github/workflows/release.yml', { from: 'publish-image:', to: 'env:' }),
        file('step-11', '.github/workflows/release.yml', { from: '# 1) Build vào Docker cục bộ' }),
        p('Trình tự <strong>build → quét → đẩy</strong>: image có lỗ hổng CRITICAL/HIGH <em>đã có bản vá</em> (<code>ignore-unfixed</code>) thì Trivy trả mã lỗi và <strong>image không được đẩy</strong>. Quyền <code>packages: write</code>, <code>id-token: write</code>, <code>attestations: write</code> chỉ khai báo ở <em>job này</em> chứ không ở mức workflow. Cuối cùng chứng nhận nguồn gốc build (attestation) để người dùng kiểm chứng image đến từ workflow nào.'),
        warn('<strong>Cần biết</strong>: <code>GITHUB_TOKEN</code> tự cấp và hết hạn khi job kết thúc: không cần lưu bí mật nào cho GHCR. Nhưng <code>docker/build-push-action</code> lần hai xây lại từ cache; quét xong một image rồi đẩy một image "xây lại" có lý thuyết khác biệt nhỏ. Cách chặt hơn là quét chính digest đã đẩy hoặc đẩy bằng cách <code>docker push</code> đúng image đã quét. <em>Tôi chưa kiểm chứng điều này trên Actions thật.</em>'),

        h('5. Test biến quy tắc thành thứ bị canh'),
        p('Quy tắc viết trong tài liệu sẽ bị bỏ quên. Quy tắc nằm trong test thì không. <code>DeliveryConfigTest</code> đọc chính các tệp YAML/Dockerfile và khẳng định:'),
        file('step-11', 'src/test/java/com/acme/blog/hygiene/DeliveryConfigTest.java', { from: 'void everyThirdPartyActionIsPinnedToAFullCommitSha', to: 'void noWorkflowUsesTheDangerousPullRequestTargetTrigger' }),
        file('step-11', 'src/test/java/com/acme/blog/hygiene/DeliveryConfigTest.java', { from: 'void theReleaseWorkflowScansBeforePushing', to: '// ─────' }),
        table(['Test khẳng định', 'Chống điều gì'], [
          ['Mọi workflow khai báo <code>permissions</code> ở mức workflow, chỉ <code>contents: read</code>', 'Quyền ghi rộng mặc định'],
          ['Mọi <code>uses:</code> ghim SHA 40 ký tự', 'Tấn công chuỗi cung ứng qua tag di động'],
          ['Không dùng <code>pull_request_target</code>', 'Chạy bí mật trên mã từ fork'],
          ['Không có lệnh <code>run</code> chứa <code>${{ github.event.* }}</code> / <code>head_ref</code>', 'Tiêm lệnh qua tên nhánh/tiêu đề PR'],
          ['Mọi job có <code>timeout-minutes</code>; tên job duy nhất toàn repo', 'Job treo tốn tiền; required check mơ hồ'],
          ['<code>checkout</code> có <code>persist-credentials: false</code>', 'Token nằm lại trong .git'],
          ['build → scan → push theo thứ tự; chỉ release có <code>packages: write</code>', 'Đẩy image chưa quét'],
          ['Compose: không bí mật cứng, cổng 127.0.0.1, read_only, cap_drop ALL', 'Cấu hình mặc định lỏng'],
          ['Dockerfile: USER số khác 0, ENTRYPOINT exec form, không <code>:latest</code>', 'Chạy root, mất SIGTERM'],
        ]),
        p('Tôi đã làm <strong>kiểm tra đột biến</strong>: cố ý phá cấu hình rồi xác nhận test chuyển sang đỏ (ghi trong commit <code>step-11</code>). Bạn nên tự lặp lại với vài quy tắc bạn quan tâm: test chưa từng thấy đỏ thì chưa chắc canh được gì.'),
        warn('Nhắc lại giới hạn: các test này đọc <strong>văn bản</strong> cấu hình. Một Dockerfile qua hết test vẫn có thể không build được.'),

        h3('Migration không bao giờ được sửa'),
        file('step-11', 'src/test/java/com/acme/blog/hygiene/MigrationImmutabilityTest.java', { from: 'void appliedMigrationsAreNeverEditedOrDeleted', to: 'void migrationNumbersAreConsecutive' }),
        p('Luật số một của migration: <strong>không sửa tệp đã chạy ở bất kỳ môi trường nào</strong>. Flyway cũng kiểm tra checksum nhưng chỉ khi chạm tới một CSDL đã có; test này bắt lỗi ngay trong pull request. Sửa tệp cũ thì đỏ và <em>không có cờ nào để "chữa"</em>; muốn đổi schema, tạo migration mới. Thêm migration thì chạy một lần với <code>-Dmigrations.update=true</code> rồi commit tệp checksum. Test thứ hai khẳng định tên đúng quy ước và số phiên bản liên tục từ 1.'),

        h('6. Tài liệu cho người đến sau'),
        ul([
          '<strong>README</strong>: chạy nhanh (cách A không cần cài PostgreSQL; cách B Docker Compose), kiến trúc, bảng API rút gọn, biến môi trường, quyết định thiết kế và <strong>giới hạn đã biết nói thẳng</strong>.',
          '<strong>8 ADR</strong> (<code>docs/adr</code>): mỗi quyết định khó đổi một trang ngắn gồm bối cảnh, quyết định, hệ quả. Ví dụ ADR-0006 dưới đây, và để ý nó đã ghi sẵn điều chưa làm.',
          '<code>SECURITY.md</code> (cách báo lỗ hổng), <code>CONTRIBUTING.md</code>, mẫu PR/issue, <code>dependabot.yml</code>, <code>LICENSE</code>.',
        ]),
        file('step-11', 'docs/adr/0006-append-only-audit-log.md'),
        file('step-11', 'README.md', { from: '## Giới hạn đã biết', to: '## Giấy phép' }),

        h('7. Bản kiểm kê trung thực cuối Dự án 1'),
        table(['Hạng mục', 'Trạng thái', 'Bằng chứng'], [
          ['328 test', 'ĐÃ CHẠY, xanh', 'Chạy trên PostgreSQL 17 thật qua Zonky (nhánh không cần Docker)'],
          ['Cài từ bản clone mới + <code>git checkout step-05</code>', 'ĐÃ CHẠY', 'Đã thử trên một bản clone mới'],
          ['Ứng dụng chạy profile prod, kiểm tra bằng curl', 'ĐÃ CHẠY', 'Mục 6 của bài 78-10'],
          ['Nhánh Testcontainers (Docker)', 'CHƯA CHẠY', 'Không có Docker; code có nhưng chưa được thực thi'],
          ['<code>docker build</code>, <code>docker compose up</code>', 'CHƯA CHẠY', 'Chỉ có test phân tích tĩnh'],
          ['Các workflow GitHub Actions', 'CHƯA CHẠY', 'SHA đã đối chiếu bằng <code>git ls-remote</code>; chưa có lượt chạy thật'],
          ['Spectral/Redocly trên hợp đồng', 'CHƯA CHẠY', 'Không được phép chạy công cụ tải về'],
          ['<code>./mvnw</code> (wrapper)', 'CHƯA CHẠY', 'Tôi dùng Maven đã cài; wrapper có trong repo nhưng chưa được thử'],
          ['Phân quyền tài khoản CSDL cho nhật ký chỉ-thêm', 'CHƯA LÀM', 'Mới có trigger (bài 78-8, bài tập 2)'],
        ]),

        h('8. Việc của bạn trên máy có Docker'),
        code('./mvnw -B -ntp verify                      # nhánh Testcontainers nếu có Docker\n./mvnw -B -DskipTests package\ndocker build -t blog-api .\ncp .env.example .env                          # rồi điền giá trị thật\ndocker compose up -d --build --wait\ncurl http://localhost:8080/actuator/health', { lang: 'bash', title: 'Chạy thử toàn bộ chuỗi giao hàng' }),
        p('Nếu một lệnh nào trong số này lỗi, đó là thông tin quý: sửa rồi viết thêm một test canh đúng chỗ vừa hỏng, giống cách các test ở mục 5 ra đời.'),

        h('9. Điểm kiểm tra: hoàn thành Dự án 1'),
        ul([
          '328 test xanh; tag <code>step-11</code>; repo clone mới chạy được theo README.',
          'Bạn tự chạy được chuỗi lệnh mục 8 (hoặc ghi lại chính xác chỗ nào lỗi).',
          'Bạn đối chiếu được từng hạng mục "chưa chạy" ở mục 7 và biến ít nhất một mục thành "đã chạy".',
          'Chấm điểm bằng thang ở bài tổng quan (<a href="#/lesson/78">bài 78</a>).',
        ]),
      ],
      summary: [
        'Image đa tầng, JRE-only, chạy non-root, ENTRYPOINT exec form; Compose không có bí mật mặc định, cổng chỉ loopback, container siết quyền.',
        'CI tối thiểu quyền, ghim SHA, quét lỗ hổng trước khi đẩy; release là nơi duy nhất có quyền ghi package.',
        'Quy tắc an toàn của cấu hình giao hàng trở thành test (kể cả kiểm tra đột biến); migration cũ không bao giờ được sửa (checksum).',
        'Nói thẳng điều chưa kiểm chứng: Docker, Compose, Actions, Spectral, wrapper, quyền CSDL; test tĩnh không thay cho chạy thật.',
      ],
      exercises: [
        { title: 'Chạy thật và vá', desc: 'Chạy chuỗi lệnh ở mục 8. Với mỗi lỗi gặp phải, sửa cấu hình rồi thêm một test canh đúng chỗ đó.', hint: 'Lỗi thường gặp: quyền ghi trong container <code>read_only</code>; kiểm tra sức khoẻ; biến môi trường thiếu.' },
        { title: 'Ghim digest cho image nền', desc: 'Thay thẻ <code>25-cds</code> bằng digest <code>@sha256:…</code> và mở rộng <code>DeliveryConfigTest</code> để bắt buộc điều đó. Đánh đổi là gì?', hint: 'Cái giá: phải cập nhật digest chủ động; Dependabot (docker) giúp việc này.' },
        { title: 'Quét đúng thứ được đẩy', desc: 'Sửa <code>release.yml</code> để image được quét chính là image được đẩy (không build lần hai). Cập nhật test thứ tự cho phù hợp.', hint: 'Đẩy trước bằng một tag tạm rồi quét digest, hoặc dùng <code>docker save</code> + cùng một lớp.' },
        { title: 'Dự án của bạn', desc: 'Áp dụng toàn bộ mục 5 cho một dự án của bạn: tối thiểu một test chặn thiếu <code>permissions</code> ở workflow và một test cấm <code>:latest</code>. Phá cấu hình để thấy test đỏ.', hint: 'Tái dùng cách parse YAML bằng SnakeYAML đã có sẵn trong Spring Boot.' },
        { title: 'Sẵn sàng cho Dự án 2', desc: 'Liệt kê ba thứ bạn sẽ làm KHÁC ở dự án tiếp theo nhờ Dự án 1 (ví dụ: viết bảng quyền trước, sinh hợp đồng từ ngày đầu, ghi ADR khi quyết định).', hint: 'Đọc lại các bảng "Chuyện đã xảy ra" của 11 bước: mỗi lỗi là một bài học.' },
      ],
      quiz: [
        { q: 'Vì sao <code>ENTRYPOINT</code> dùng dạng mảng?', options: ['Cho đẹp', 'JVM là PID 1 nên nhận SIGTERM và tắt êm; dạng chuỗi chạy qua shell nên tín hiệu không tới JVM', 'Docker bắt buộc', 'Để nhanh hơn'], answer: 1, explain: 'Tắt êm cần tín hiệu tới đúng tiến trình Java.' },
        { q: 'Vì sao ghim action theo SHA thay vì <code>@v4</code>?', options: ['SHA ngắn hơn', 'Tag di động có thể bị trỏ sang mã khác; SHA thì bất biến', 'GitHub bắt buộc', 'Để chạy nhanh'], answer: 1, explain: 'Chống tấn công chuỗi cung ứng; Dependabot cập nhật SHA có kiểm soát.' },
        { q: 'Trình tự đúng trong workflow phát hành là gì?', options: ['Đẩy → quét', 'Build → quét → đẩy; quét thất bại thì không đẩy', 'Quét → build → đẩy', 'Chỉ build'], answer: 1, explain: 'Image có lỗ hổng nghiêm trọng đã có bản vá không được phép ra kho.' },
        { q: 'Test <code>DeliveryConfigTest</code> chứng minh được điều gì và KHÔNG chứng minh được điều gì?', options: ['Chứng minh Dockerfile build được', 'Chứng minh cấu hình có những quy tắc an toàn cần có (phân tích văn bản); không chứng minh nó chạy được', 'Chứng minh workflow chạy xanh', 'Không chứng minh gì'], answer: 1, explain: 'Test tĩnh canh quy tắc, không thay cho việc chạy thật.' },
        { q: 'Vì sao không bao giờ được sửa tệp migration đã chạy?', options: ['Cho gọn', 'Môi trường khác đã chạy bản cũ; sửa làm lệch schema giữa các môi trường và Flyway báo sai checksum', 'Vì Git', 'Vì tốc độ'], answer: 1, explain: 'Muốn đổi schema thì tạo migration mới.' },
      ],
    },

  });
})();
