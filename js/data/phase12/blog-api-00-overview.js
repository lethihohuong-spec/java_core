(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    78: {
      time: '25–40 giờ (11 bước)', level: 'Tổng hợp',
      project: true,
      goals: [
        'Xây từng bước một REST API blog nhiều người dùng hoàn chỉnh: JWT, phân quyền theo chủ sở hữu, kiểm soát đồng thời, quản trị có kiểm toán',
        'Dùng mã tham chiếu THẬT đã chạy và qua 328 test, mỗi bước có một git tag để đối chiếu và quay lại',
        'Hiểu vì sao từng quyết định được đưa ra, và những lỗi thật gặp phải trên đường đi',
        'Kết thúc với repo giao được: Docker, Compose, CI/CD, OpenAPI, README, ADR',
      ],
      blocks: [
        note('Dự án này được xây <strong>thật</strong>, từng bước, trên Java 25 + Spring Boot 4.2.0 + PostgreSQL 17, và chạy test ở mỗi bước. Mã trong các trang là <em>bản sao chính xác</em> của mã đã qua test (tự sinh từ các tag Git, không chép tay). Các lỗi trong mục "Chuyện đã xảy ra" là lỗi <strong>tôi thực sự gặp</strong> khi xây, không phải ví dụ bịa. Đọc kỹ bảng "Đã kiểm chứng và chưa kiểm chứng" ở mục 5.'),

        h('Bắt đầu từ đây: cách làm từng bước'),
        p('Mỗi bước có một trang riêng (<a href="#/lesson/78-1">Bước 1</a> … <a href="#/lesson/78-11">Bước 11</a>). Đầu mỗi trang có mục <strong>"Thực hành: làm từng bước"</strong>: danh sách việc theo thứ tự, <strong>nội dung đầy đủ của từng tệp</strong> (bấm để mở, có nút sao chép), lệnh chạy và kết quả mong đợi. Phần giải thích "vì sao" nằm ngay bên dưới. Quy trình lặp lại ở mỗi bước:'),
        ol([
          '<strong>Mở trang bước</strong> và đọc bảng "Danh sách việc": bạn thấy trước cần tạo hay sửa tệp nào, bao nhiêu test mới.',
          '<strong>Làm lần lượt từng việc</strong> theo thứ tự: mở mục tương ứng, chép nội dung tệp (tạo mới) hoặc áp phần <code>+</code>/<code>-</code> (sửa).',
          '<strong>Xong giai đoạn B</strong> (mã ứng dụng) thì chạy <code>mvn -B -ntp -DskipTests compile</code>: phải <code>BUILD SUCCESS</code>.',
          '<strong>Xong giai đoạn C</strong> (test) thì chạy <code>mvn -B -ntp test</code>: số test phải đúng con số của bước.',
          '<strong>Đọc phần giải thích</strong> bên dưới để hiểu từng quyết định, rồi làm bài tập và quiz.',
          '<strong>Chốt bước</strong> bằng <code>git commit</code> và <code>git tag step-NN</code>, rồi sang bước kế tiếp. Kẹt thì so với mã tham chiếu (mục 7).',
        ]),
        code(J`mkdir blog-api && cd blog-api
git init
# Bước 1 sẽ sinh khung dự án (curl start.spring.io) rồi thay pom.xml bằng bản trong bài.
# Sau đó mỗi bước: làm theo trang bài, mvn test, git commit, git tag step-NN.`, { lang: 'bash', title: 'Chuẩn bị thư mục dự án của bạn (một lần)' }),
        note('<strong>Danh sách việc này đã được kiểm chứng thế nào?</strong> (1) Tôi giả lập người học: áp dụng danh sách của từng bước và so với cây tệp thật của tag: <em>khớp tuyệt đối ở cả 11 bước, không có tệp bị xoá</em>. (2) Với bước 11, tôi dựng lại cả dự án từ đúng danh sách (bỏ các tệp "sinh bằng lệnh", sinh lại bằng đúng lệnh bài nói, thêm <code>LICENSE</code>) và chạy <code>mvn test</code>: <strong>328 test xanh</strong>, hai tệp sinh ra giống hệt bản trong tag. Lần dựng đó cũng bắt được một điều: thiếu <code>LICENSE</code> thì test <code>communityFilesExist</code> đỏ, nên bài ghi nó là bắt buộc. <em>Chưa làm</em>: chạy riêng <code>mvn test</code> trên bản dựng lại của từng bước từ 1 đến 10 (số test mỗi bước dựa trên lần chạy lúc xây).'),
        tip('<strong>Bắt đầu ngay:</strong> <a href="#/lesson/78-1">Bước 1: Khởi tạo dự án và hạ tầng kiểm thử</a>. Trước đó hãy xem mục 6 (chuẩn bị môi trường) và mục 5 (điều đã/chưa kiểm chứng).'),

        h('1. Đề bài'),
        p('<strong>Blog API</strong>: người dùng đăng ký và đăng nhập, viết bài (nháp hoặc công khai), gắn thẻ, bình luận; khách đọc được bài công khai; quản trị viên kiểm duyệt. Biến thể dễ hơn là Todo API nhiều người dùng; mọi yêu cầu áp dụng tương tự. Mục tiêu là <em>một dịch vụ nhỏ nhưng làm đúng mọi điều cơ bản</em>, đủ tốt để người đánh giá mã nghĩ "người này biết mình đang làm gì".'),

        h('2. Kết quả cuối cùng'),
        table(['Hạng mục', 'Kết quả đo được'], [
          ['Công nghệ', 'Java 25, Spring Boot 4.2.0, Spring Security 7, Hibernate, PostgreSQL 17, Flyway, springdoc 3.2.1'],
          ['Số bước / tag Git', '11 bước, tag <code>step-01</code> … <code>step-11</code>'],
          ['Số test', '<strong>328</strong> test, tất cả trên PostgreSQL 17 thật (không H2). Tăng dần: 1 → 17 → 34 → 65 → 100 → 115 → 129 → 147 → 293 → 313 → 328'],
          ['Số tệp trong repo', '131 tệp được theo dõi'],
          ['Thời gian chạy toàn bộ test', 'khoảng 45–95 giây (kể cả khởi động PostgreSQL và build)'],
          ['Layered jar', 'lớp <code>application</code> chỉ <strong>118 KB</strong>, lớp <code>dependencies</code> 63,5 MB: sửa code chỉ đẩy lại 118 KB'],
          ['Endpoint', '18 đường dẫn <code>/api</code> (22 thao tác) trong <code>docs/openapi.yaml</code>'],
          ['Bảng phân quyền', '28 endpoint × 5 loại người dùng = 140 ca kiểm tra trong MỘT test'],
        ]),

        h('3. API cuối cùng'),
        table(['Method + đường dẫn', 'Mô tả', 'Ai gọi được'], [
          ['<code>POST /api/auth/register</code>, <code>POST /api/auth/login</code>', 'Đăng ký; đăng nhập nhận JWT', 'Khách'],
          ['<code>GET /api/posts</code>', 'Bài đã đăng: lọc <code>tag</code>, tìm <code>q</code>, phân trang <code>page/size/sort</code>', 'Mọi người'],
          ['<code>GET /api/posts/{id}</code>', 'Chi tiết bài (nháp: chỉ tác giả/quản trị); trả <code>ETag</code>', 'Mọi người (có điều kiện)'],
          ['<code>POST /api/posts</code>', 'Tạo bài (luôn là nháp, tác giả là người gọi)', 'Đã đăng nhập'],
          ['<code>PUT /api/posts/{id}</code>', 'Sửa bài, <strong>bắt buộc</strong> <code>If-Match</code>', 'Tác giả'],
          ['<code>POST /api/posts/{id}/publish</code>, <code>/unpublish</code>', 'Công khai / gỡ công khai (idempotent)', 'Tác giả'],
          ['<code>DELETE /api/posts/{id}</code>', 'Xoá bài kèm bình luận', 'Tác giả'],
          ['<code>GET/POST /api/posts/{id}/comments</code>', 'Đọc / viết bình luận (chỉ dưới bài đã đăng)', 'Mọi người / đã đăng nhập'],
          ['<code>DELETE /api/comments/{id}</code>', 'Xoá bình luận', 'Tác giả bình luận, tác giả bài, quản trị'],
          ['<code>GET /api/me</code>, <code>GET /api/me/posts</code>, <code>POST /api/me/password</code>', 'Tài khoản của tôi', 'Đã đăng nhập'],
          ['<code>GET /api/tags</code>', 'Thẻ phổ biến (chỉ đếm bài đã đăng)', 'Mọi người'],
          ['<code>/api/admin/**</code>', 'Người dùng, khoá/mở tài khoản, gỡ nội dung, nhật ký kiểm toán', 'Chỉ <code>ROLE_ADMIN</code>'],
        ]),

        h('4. Bản đồ 11 bước'),
        p('Mỗi bước kết thúc bằng <strong>một commit có tag</strong> và một bộ test xanh. Đừng bỏ qua bước: các bước sau dựa trên mã và test của bước trước.'),
        table(['Bước', 'Nội dung', 'Test sau bước', 'Bài học cốt lõi'], [
          ['<a href="#/lesson/78-1">1</a>', 'Khởi tạo dự án, hạ tầng test trên PostgreSQL thật', '1', 'Test trung thực với production; một CSDL thật dùng chung'],
          ['<a href="#/lesson/78-2">2</a>', 'Schema Flyway, entity, ràng buộc ở CSDL', '17', 'CSDL là lớp phòng thủ cuối cùng'],
          ['<a href="#/lesson/78-3">3</a>', 'Lỗi Problem Details, phân trang an toàn', '34', 'Một hợp đồng lỗi duy nhất, không rò rỉ'],
          ['<a href="#/lesson/78-4">4</a>', 'Đăng ký, đăng nhập, JWT, bảo mật', '65', 'Quyền lấy từ CSDL; chống dò email; chống brute force'],
          ['<a href="#/lesson/78-5">5</a>', 'Bài viết: CRUD, phân quyền chủ sở hữu, ETag', '100', 'BOLA, mass assignment, mất cập nhật'],
          ['<a href="#/lesson/78-6">6</a>', 'Danh sách, tìm kiếm, phân trang, thẻ', '115', 'Không N+1 (đo được); LIKE an toàn'],
          ['<a href="#/lesson/78-7">7</a>', 'Bình luận', '129', 'Ma trận ai được xoá gì'],
          ['<a href="#/lesson/78-8">8</a>', 'Quản trị, nhật ký kiểm toán chỉ-thêm', '147', 'Bất biến do CSDL thực thi'],
          ['<a href="#/lesson/78-9">9</a>', 'Gia cố, bảng quyền trung tâm', '293', 'Test hồi quy bảo mật quan trọng nhất'],
          ['<a href="#/lesson/78-10">10</a>', 'OpenAPI, mã tương quan, log, môi trường', '313', 'Hợp đồng API là một tệp được commit'],
          ['<a href="#/lesson/78-11">11</a>', 'Docker, Compose, CI/CD, README, ADR', '328', 'Biến quy tắc giao hàng thành test'],
        ]),

        h3('Số liệu từng bước (sinh tự động từ các tag Git)'),
        ...window.BLOG.projectIndex(),

        h('5. Đã kiểm chứng và chưa kiểm chứng (nói thẳng)'),
        table(['Phần', 'Trạng thái', 'Bằng chứng / lý do'], [
          ['Toàn bộ mã Java, SQL, 328 test', '<strong>Đã chạy</strong>', 'Chạy trên PostgreSQL 17.12 thật (bản nhúng Zonky); cả trong bản clone sạch và tại <code>step-05</code>'],
          ['Ứng dụng thật qua HTTP', '<strong>Đã chạy</strong>', 'Chạy trên cổng 8095, gọi bằng <code>curl</code>; cả profile <code>dev</code> và <code>prod</code>'],
          ['Nhánh Testcontainers (có Docker)', '<strong>Chưa chạy</strong>', 'Máy xây dự án <strong>không có Docker</strong>. Mã biên dịch được và theo mẫu Boot sinh ra, nhưng chưa từng chạy'],
          ['<code>docker build</code>, <code>docker compose</code>', '<strong>Chưa chạy</strong>', 'Không có Docker. Chỉ kiểm chứng bước <code>jarmode=tools extract --layers</code> và hình dạng tệp qua test cấu hình'],
          ['Workflow GitHub Actions', '<strong>Chưa chạy</strong>', 'Chưa đẩy lên GitHub. Đã kiểm tra cú pháp YAML + quy tắc an toàn bằng test, và <strong>mỗi SHA đã đối chiếu với tag thật</strong> bằng <code>git ls-remote</code>'],
          ['Lint hợp đồng bằng Spectral', '<strong>Chưa chạy</strong>', 'Cần tải gói từ npm: bị chặn, để bạn tự chạy (bước 10)'],
          ['<code>./mvnw</code> (Maven Wrapper)', '<strong>Chưa chạy</strong>', 'Tôi dùng <code>mvn</code> cài sẵn (Maven 3.10); wrapper do Spring Initializr sinh, chưa thử tải'],
        ]),
        warn('<strong>Hãy tự chạy các phần "chưa chạy" trên máy bạn và coi lỗi (nếu có) như một phần của bài học.</strong> Đặc biệt: nếu có Docker, <code>./mvnw verify</code> sẽ dùng Testcontainers thay vì PostgreSQL nhúng: đó là lần đầu nhánh mã đó được chạy.'),

        h('6. Chuẩn bị môi trường'),
        table(['Cần', 'Phiên bản', 'Kiểm tra'], [
          ['JDK', '25 (Temurin hoặc bản khác)', '<code>java -version</code> và <code>echo $JAVA_HOME</code>'],
          ['Maven', '3.9+ (hoặc dùng wrapper <code>./mvnw</code>)', '<code>mvn -v</code> (xem dòng "Java version")'],
          ['Git', 'bất kỳ bản gần đây', '<code>git --version</code>'],
          ['Docker', 'tuỳ chọn', '<code>docker version</code>. Có thì test dùng Testcontainers; không thì dùng PostgreSQL nhúng'],
          ['Cổng 8080', 'rảnh (hoặc đặt <code>SERVER_PORT</code>)', '—'],
        ]),
        warn('<strong>Cạm bẫy thật:</strong> <code>java</code> trong PATH của tôi là bản <strong>20</strong> trong khi <code>JAVA_HOME</code> (và Maven) dùng bản 25. Lệnh <code>java -version</code> và <code>mvn -v</code> có thể cho hai kết quả khác nhau. Dòng "Java version" của <code>mvn -v</code> mới là thứ quyết định việc build.'),
        ul([
          '<strong>Mạng công ty/proxy chặn TLS</strong> có thể làm Maven báo lỗi chứng chỉ (PKIX). Cách xử lý phụ thuộc môi trường; trên Windows nhờ JDK dùng kho chứng chỉ của hệ điều hành bằng <code>MAVEN_OPTS=-Djavax.net.ssl.trustStoreType=WINDOWS-ROOT</code>.',
          '<strong>PowerShell:</strong> đặt tham số Maven có dấu chấm trong dấu nháy (<code>\'-Dopenapi.update=true\'</code>), nếu không PowerShell tách chuỗi tại dấu chấm.',
          '<strong>Windows và tiếng Việt trong <code>curl -d</code></strong> có thể mất dấu: đặt JSON vào tệp UTF-8 và dùng <code>--data-binary @tep.json</code>.',
        ]),

        h('7. Cách dùng mã tham chiếu'),
        code(J`
cd projects/blog-api
git log --oneline            # 11 commit, mỗi commit một bước
git checkout step-05         # xem đúng trạng thái sau bước 5 (100 test xanh)
git diff step-04 step-05     # xem CHÍNH XÁC bước 5 đã thêm gì
git checkout main            # quay lại bản cuối
`, { lang: 'bash' }),
        tip('Cách học tốt nhất: <strong>tự gõ</strong> từng bước từ trang bài học, chạy test, và chỉ mở tag để đối chiếu khi bị kẹt. Chép nguyên văn sẽ cho bạn một dự án chạy được và rất ít hiểu biết.'),

        h('8. Rubric tự đánh giá'),
        table(['Hạng mục', 'Trọng số', 'Đạt khi'], [
          ['<strong>Đúng chức năng</strong>', '20%', 'Mọi endpoint ở mục 3 hoạt động, mã trạng thái chuẩn, lỗi thống nhất, validation đầy đủ'],
          ['<strong>Bảo mật</strong>', '25%', 'Không BOLA, không mass assignment, mật khẩu/JWT đúng cách, giới hạn đăng nhập, không bí mật trong Git/log'],
          ['<strong>Dữ liệu</strong>', '15%', 'Schema có ràng buộc, chỉ mục theo truy vấn, migration sạch, không N+1 (có số đo), khoá lạc quan'],
          ['<strong>Kiểm thử</strong>', '20%', 'Test nhiều tầng, bảng quyền, test đồng thời; <code>mvn verify</code> xanh trên bản clone sạch'],
          ['<strong>Vận hành & tài liệu</strong>', '20%', 'Docker/Compose, CI, OpenAPI được commit, README chạy trong 5 phút, ít nhất 6 ADR'],
        ]),
        h3('Mở rộng sau khi xong'),
        ul([
          'Tải ảnh bìa lên kho đối tượng (MinIO/S3) với kiểm tra loại và kích thước tệp.',
          'Refresh token xoay vòng, lưu băm phía server, thu hồi được (bài 47-48), hoặc chuyển sang Keycloak.',
          'Tìm kiếm full-text bằng <code>tsvector</code> + GIN và so sánh bằng <code>EXPLAIN ANALYZE</code>.',
          'Giới hạn tốc độ dùng chung bằng Redis hoặc ở gateway (bài 73), và đo bằng k6.',
          'Chạy Spectral lint và phát hiện thay đổi phá vỡ tương thích trong CI.',
        ]),
      ],
      summary: [
        'Dự án 1 được xây thật qua 11 bước có tag Git, 328 test xanh trên PostgreSQL 17 thật, mã trong bài là bản sao chính xác của mã đã chạy.',
        'Trọng tâm bảo mật: quyền sở hữu đối tượng ở server (404/403), JWT với quyền lấy từ CSDL, chống brute force và dò email, mã nguồn lỗi không rò rỉ, nhật ký kiểm toán chỉ-thêm.',
        'Phần Docker, Compose, GitHub Actions và nhánh Testcontainers chưa được chạy ở máy xây: bạn cần tự kiểm chứng.',
      ],
      exercises: [
        { title: 'Chuẩn bị môi trường', desc: 'Cài JDK 25, Maven, Git. Chạy <code>java -version</code>, <code>mvn -v</code> và đối chiếu dòng "Java version". Ghi lại phiên bản và nếu <code>java</code> và Maven dùng hai bản khác nhau thì sửa <code>JAVA_HOME</code>.', hint: 'Bước 1 sẽ thất bại khó hiểu nếu Maven dùng JDK cũ hơn 25.' },
        { title: 'Đọc trước toàn bộ bản đồ', desc: 'Đọc bảng 11 bước và dự đoán: bước nào chứa nhiều rủi ro bảo mật nhất? Viết ra 3 lỗi bạn nghĩ sẽ gặp. So lại sau khi làm xong.', hint: 'Việc dự đoán rồi đối chiếu là cách nhanh nhất để thấy phần nào bạn còn chưa chắc.' },
      ],
      quiz: [],
    },

  });
})();
