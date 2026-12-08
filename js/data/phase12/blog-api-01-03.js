(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;
  const { file, where } = window.BLOG;

  Object.assign(window.LESSONS, {

    /* ═════════════════════════ BƯỚC 1 ═════════════════════════ */
    '78-1': {
      time: '90 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Sinh khung dự án Spring Boot 4.2 (Java 25) từ start.spring.io và hiểu các starter đã đổi tên ở Boot 4',
        'Dựng hạ tầng test chạy trên PostgreSQL 17 THẬT: Testcontainers khi có Docker, PostgreSQL nhúng khi không',
        'Cấu hình ứng dụng không chứa bí mật; chạy được ứng dụng ở máy dev mà không cần cài PostgreSQL',
        'Hoàn thành bước với 1 test xanh và commit đầu tiên có tag step-01',
      ],
      blocks: [
        where('step-01', 'Sau bước này: 1 test xanh.'),
        ...window.BLOG.handsOn('step-01'),

        h('1. Vì sao bắt đầu từ hạ tầng test?'),
        p('Phần lớn lỗi nghiêm trọng của API nằm ở <strong>dữ liệu và bảo mật</strong>, không nằm ở logic thuần. Muốn test chúng đáng tin, test phải chạy trên cùng loại CSDL với production. Vì vậy trước khi viết dòng nghiệp vụ nào, ta dựng bộ khung để mọi test từ đây về sau chạy trên <strong>PostgreSQL thật</strong>.'),
        table(['Lựa chọn', 'Ưu', 'Nhược'], [
          ['H2 chế độ PostgreSQL', 'Nhanh, không cần cài gì', '<strong>Không phải PostgreSQL</strong>: <code>CHECK</code>, trigger, chỉ mục, độ chính xác <code>timestamptz</code> khác nhau; lỗi chỉ lộ ở production'],
          ['Testcontainers (Docker)', 'Chuẩn ngành, giống production nhất', 'Cần Docker'],
          ['PostgreSQL nhúng (Zonky)', 'Binary PostgreSQL thật chạy như tiến trình cục bộ, không cần Docker', 'Tải binary lần đầu; chỉ cho test/dev'],
        ]),
        p('Ta dùng <strong>cả hai nhánh sau</strong>, tự chọn lúc chạy: có Docker thì Testcontainers, không thì Zonky. Cả hai đều là PostgreSQL <strong>17</strong>. (Quyết định này được ghi thành ADR-0005 ở bước 11.)'),

        h('2. Sinh khung dự án'),
        p('Spring Initializr có API HTTP; dùng nó thay vì gõ <code>pom.xml</code> từ đầu để nhận đúng tên starter của Boot 4.2.0:'),
        code(J`
curl -s https://start.spring.io/starter.zip -o blog.zip \
  -d type=maven-project -d language=java -d bootVersion=4.2.0 \
  -d baseDir=blog-api -d groupId=com.acme -d artifactId=blog-api -d name=blog-api \
  -d packageName=com.acme.blog -d javaVersion=25 \
  -d dependencies=web,data-jpa,security,oauth2-resource-server,validation,flyway,actuator,postgresql,configuration-processor,testcontainers
unzip -q blog.zip && cd blog-api
`, { lang: 'bash' }),
        note('Tôi đã kiểm tra trực tiếp danh sách phiên bản của start.spring.io: <strong>Spring Boot 4.2.0 là bản GA</strong> (không phải RC) và Java 25 được hỗ trợ.'),
        warn('<strong>Điều đã thay đổi ở Boot 4 mà bạn sẽ thấy trong <code>pom.xml</code>:</strong> web là <code>spring-boot-starter-<strong>webmvc</strong></code>; OAuth2 resource server là <code>spring-boot-starter-security-oauth2-resource-server</code>; Flyway cần cả <code>spring-boot-starter-flyway</code> lẫn <code>flyway-database-postgresql</code>; và <strong>mỗi module có một starter test riêng</strong> (<code>…-webmvc-test</code>, <code>…-data-jpa-test</code>, <code>…-security-test</code>…) thay vì một <code>spring-boot-starter-test</code> duy nhất. Các annotation test cũng đổi package (ví dụ <code>org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc</code>, <code>org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest</code>). Đừng chép ví dụ Boot 3 cũ.'),

        h('3. Chỉnh <code>pom.xml</code>'),
        p('Bản sinh ra dùng <code>postgres:latest</code> (không ghim) và chưa có phương án không-Docker. Ta (1) ghim PostgreSQL 17 cho cả hai nhánh, (2) thêm Zonky, (3) chạy Mockito như Java agent. Các đoạn quan trọng:'),
        file('step-01', 'pom.xml', { from: '<properties>', to: '</dependencyManagement>' }),
        file('step-01', 'pom.xml', { from: 'Cách A (khuyến nghị)', to: '</dependencies>' }),
        file('step-01', 'pom.xml', { from: 'Mockito như một Java agent', to: '</plugin>' }),
        warn('<strong>Lỗi thật tôi gặp ở đây:</strong> sau khi thêm <code>argLine</code> của surefire dạng <code>@{argLine} -javaagent:…</code>, JVM của test không khởi động được: <code>Error: could not open `{argLine}\'</code>. Lý do: <code>@{argLine}</code> chỉ được thay thế khi có plugin khác (như JaCoCo) <em>định nghĩa</em> thuộc tính <code>argLine</code>; nếu không, JVM nhận nguyên chuỗi <code>@{argLine}</code>. Cách sửa chuẩn: khai báo <code>&lt;argLine&gt;&lt;/argLine&gt;</code> rỗng trong <code>&lt;properties&gt;</code> (đã có ở đoạn trên). Mockito cần chạy như agent vì JDK mới không còn cho nó tự gắn vào.'),

        h('4. Cấu hình ứng dụng: không bí mật nào trong repo'),
        file('step-01', 'src/main/resources/application.yaml'),
        ul([
          '<strong><code>open-in-view: false</code></strong>: không giữ phiên Hibernate suốt request. Mặc định (true) che giấu các truy vấn lười ở tầng web và gây N+1 khó thấy. Ta chủ động nạp dữ liệu trong tầng dịch vụ.',
          '<strong><code>ddl-auto: validate</code></strong>: schema do Flyway quản lý; Hibernate chỉ <em>kiểm tra khớp</em>, không tự sửa. Lệch giữa entity và schema làm ứng dụng không khởi động: thà thấy lỗi ngay còn hơn lỗi ở runtime.',
          '<strong>Mật khẩu CSDL</strong> lấy từ <code>DB_PASSWORD</code>, mặc định rỗng: không có bí mật nào có thể bị commit nhầm.',
          '<strong>Chỉ phơi <code>health,info</code></strong> của Actuator; mọi endpoint khác (<code>env</code>, <code>beans</code>…) không tồn tại.',
        ]),

        h('5. Một PostgreSQL thật dùng chung cho cả bộ test'),
        p('Lớp <code>TestPostgres</code> khởi động <strong>một lần cho cả JVM</strong> và chọn nhánh tự động:'),
        file('step-01', 'src/test/java/com/acme/blog/support/TestPostgres.java'),
        p('Lớp cấu hình trỏ ứng dụng vào PostgreSQL đó, và một annotation gom mọi thứ test tích hợp cần:'),
        file('step-01', 'src/test/java/com/acme/blog/support/TestPostgresConfiguration.java'),
        file('step-01', 'src/test/java/com/acme/blog/support/IntegrationTest.java'),
        p('<code>DevApplication</code> cho phép <strong>chạy ứng dụng thật ở máy dev mà không cài PostgreSQL</strong> (cùng cơ chế, dành cho phát triển):'),
        file('step-01', 'src/test/java/com/acme/blog/DevApplication.java'),
        file('step-01', 'src/test/resources/application-test.yaml'),

        h('6. Test đầu tiên: khói'),
        file('step-01', 'src/test/java/com/acme/blog/ApplicationSmokeTest.java'),
        code(J`
./mvnw verify
`, { lang: 'bash' }),
        p('Kết quả thật trên máy xây dự án (không có Docker, nên dùng nhánh Zonky):'),
        code(J`
ERROR ... o.t.d.DockerClientProviderStrategy : Could not find a valid Docker environment. ...
>>> PostgreSQL dựng bằng: Zonky embedded PostgreSQL | PostgreSQL 17.12 on x86_64-windows, compiled by msvc-19.44.35229, 64-bit
[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
`, { lang: 'text', title: 'Đầu ra thật' }),
        note('Dòng <code>ERROR … Could not find a valid Docker environment</code> do Testcontainers ghi ra khi không tìm thấy Docker, <strong>trước khi</strong> mã của ta bắt ngoại lệ và chuyển sang PostgreSQL nhúng. Nó ồn nhưng vô hại. Nếu máy bạn <em>có</em> Docker, bạn sẽ thấy dòng "Testcontainers (postgres:17-alpine)" thay vì "Zonky": đây là nhánh tôi <strong>chưa chạy được</strong>.'),

        h('7. Commit và tag'),
        code(J`
git init -b main && git add -A
git commit -m "step-01: khởi tạo dự án Spring Boot 4.2 và hạ tầng test trên PostgreSQL thật"
git tag step-01
`, { lang: 'bash' }),

        h('8. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['<code>Error: could not open `{argLine}\'</code>, JVM test không chạy', '<code>@{argLine}</code> không được thay thế khi chưa có ai định nghĩa thuộc tính <code>argLine</code>', 'Khai báo <code>&lt;argLine&gt;&lt;/argLine&gt;</code> rỗng trong <code>properties</code>'],
          ['Cảnh báo "Mockito is currently self-attaching…"', 'JDK mới sắp cấm tự gắn agent', 'Chạy Mockito như <code>-javaagent</code> qua <code>maven-dependency-plugin:properties</code> + <code>argLine</code>'],
          ['Dòng <code>ERROR</code> của Testcontainers khi không có Docker', 'Nhánh Docker thử trước rồi mới chuyển sang bản nhúng', 'Vô hại; bắt ngoại lệ trong <code>dockerAvailable()</code>'],
          ['<code>java -version</code> báo 20, Maven lại dùng 25', '<code>PATH</code> và <code>JAVA_HOME</code> trỏ hai JDK khác nhau', 'Tin dòng "Java version" của <code>mvn -v</code>; sửa <code>JAVA_HOME</code>'],
          ['Cảnh báo 401 từ <code>maven.pkg.github.com</code> và <code>pkgs.visualstudio.com</code>', 'Flyway khai báo thêm kho Maven cần đăng nhập trong POM của nó', 'Vô hại với build của ta'],
        ]),

        h('9. Điểm kiểm tra'),
        ul([
          '<code>mvn verify</code> xanh, 1 test, thấy dòng "PostgreSQL 17" trong đầu ra.',
          'Repo có đúng 1 commit và tag <code>step-01</code>; <code>git status</code> sạch; <code>.env</code> nằm trong <code>.gitignore</code>.',
          'Bạn giải thích được vì sao test dùng PostgreSQL 17 thật chứ không phải H2.',
        ]),
      ],
      summary: [
        'Boot 4.2.0 là GA; start.spring.io sinh khung với starter đã đổi tên và starter test theo module.',
        'Test chạy trên PostgreSQL 17 thật: Testcontainers nếu có Docker, Zonky nếu không; một CSDL dùng chung cho cả bộ test.',
        '<code>@{argLine}</code> cần thuộc tính <code>argLine</code> được khai báo; <code>open-in-view=false</code> và <code>ddl-auto=validate</code> là mặc định tốt.',
      ],
      exercises: [
        { title: 'Dựng bước 1 từ đầu', desc: 'Sinh khung bằng <code>curl</code> ở mục 2, tự viết lại <code>TestPostgres</code>, <code>IntegrationTest</code>, <code>ApplicationSmokeTest</code> và chạy <code>mvn verify</code> cho tới khi xanh. Ghi lại mọi lỗi bạn gặp.', hint: 'Nếu bạn gặp lỗi mà bảng mục 8 không có, hãy thêm một dòng vào bảng của bạn.' },
        { title: 'Chạy ứng dụng ở máy dev', desc: 'Chạy <code>DevApplication</code> (từ IDE hoặc <code>./mvnw spring-boot:test-run</code>) và gọi <code>/actuator/health</code>. Dừng bằng Ctrl+C và chứng minh không còn tiến trình <code>postgres</code> mồ côi.', hint: 'Dừng cứng JVM (kill -9) để lại các tiến trình PostgreSQL nhúng; Ctrl+C thì shutdown hook dọn sạch.' },
        { title: 'Đổi phiên bản PostgreSQL', desc: 'Đổi <code>postgres.major</code> và phiên bản Zonky/image cùng lúc sang 18. Test khói có còn xanh không? Điều này cho bạn biết gì về việc ghim phiên bản?', hint: 'Test khói đang khẳng định chuỗi bắt đầu bằng "PostgreSQL 17": nó phải đỏ.' },
      ],
      quiz: [
        { q: 'Vì sao test của dự án này không dùng H2?', options: ['H2 quá chậm', 'H2 không phải PostgreSQL: ràng buộc, trigger, chỉ mục và độ chính xác thời gian khác nhau nên lỗi chỉ lộ ở production', 'H2 không hỗ trợ Spring Boot 4', 'H2 cần giấy phép'], answer: 1, explain: 'Test chỉ đáng tin khi chạy trên cùng loại CSDL với production.' },
        { q: 'Vì sao <code>spring.jpa.open-in-view</code> được đặt <code>false</code>?', options: ['Để Hibernate nhanh hơn', 'Để các truy vấn lười không âm thầm xảy ra ở tầng web (che giấu N+1); dữ liệu cần được nạp có chủ đích trong tầng dịch vụ', 'Vì Boot 4 cấm', 'Để giảm bộ nhớ heap'], answer: 1, explain: 'Mặc định true giữ phiên suốt request và cho phép lazy loading ở bất cứ đâu, che giấu vấn đề.' },
        { q: 'Vì sao <code>ddl-auto</code> là <code>validate</code> chứ không phải <code>update</code>?', options: ['<code>update</code> chậm', 'Schema do Flyway quản lý có phiên bản và kiểm soát; Hibernate tự sửa schema sẽ phá vỡ điều đó. <code>validate</code> chỉ kiểm tra khớp và báo lỗi sớm', 'validate nhanh hơn', 'Không có khác biệt'], answer: 1, explain: 'Migration có phiên bản là nguồn sự thật duy nhất của schema.' },
      ],
    },

    /* ═════════════════════════ BƯỚC 2 ═════════════════════════ */
    '78-2': {
      time: '120 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Thiết kế schema PostgreSQL với ràng buộc ở tầng CSDL và quản lý bằng Flyway',
        'Viết entity JPA không có setter công khai, có khoá lạc quan, tránh N+1 cho thẻ',
        'Kiểm thử trực tiếp các ràng buộc bằng SQL thuần, và ánh xạ JPA trên PostgreSQL thật',
        'Hiểu vì sao chỉ mục trên <code>lower(email)</code> không dùng được cho <code>email = ?</code>',
      ],
      blocks: [
        where('step-02', 'Sau bước này: 17 test xanh.'),
        ...window.BLOG.handsOn('step-02'),

        h('1. Nguyên tắc: CSDL là lớp phòng thủ cuối cùng'),
        p('Mọi bất biến quan trọng được khai báo <strong>ở CSDL</strong> (<code>NOT NULL</code>, <code>UNIQUE</code>, <code>CHECK</code>, khoá ngoại), không chỉ trong Java. Lý do: code có lỗi, có nhiều đường ghi (migration, script, công cụ quản trị, ứng dụng khác), và CSDL là nơi duy nhất <em>không thể bị bỏ qua</em>. Validation ở Java cho thông báo đẹp; ràng buộc ở CSDL cho sự đảm bảo.'),

        h('2. Schema V1'),
        file('step-02', 'src/main/resources/db/migration/V1__init_schema.sql'),
        h3('Những quyết định đáng chú ý'),
        ul([
          '<strong>Khoá chính UUID</strong>: không đoán được và không liệt kê tuần tự được (<code>/posts/1</code>, <code>/posts/2</code>…), giảm rủi ro dò id. Đổi lại chỉ mục lớn hơn và không có thứ tự theo thời gian.',
          '<strong>Email luôn chữ thường, ép bằng <code>CHECK (email = lower(email))</code></strong> cộng chỉ mục unique thường. Xem mục 3: đây là kết quả của một lần sửa thiết kế.',
          '<strong><code>CHECK ((status = \'PUBLISHED\') = (published_at IS NOT NULL))</code></strong>: bài công khai phải có ngày đăng, bài nháp thì không được có. Một bất biến liên cột mà code Java rất dễ quên.',
          '<strong><code>version BIGINT</code></strong>: cột cho khoá lạc quan (bước 5).',
          '<strong><code>ON DELETE CASCADE</code></strong> chỉ ở quan hệ "thuộc về" (bình luận, liên kết thẻ của bài); thẻ và tác giả <em>không</em> bị xoá theo.',
          '<strong>Chỉ mục theo truy vấn thật</strong>: <code>(status, published_at DESC)</code> cho danh sách công khai; <code>(author_id, created_at DESC)</code> cho "bài của tôi"; <code>(post_id, created_at)</code> cho bình luận.',
        ]),
        warn('<strong>Luật bất di bất dịch của migration:</strong> không bao giờ sửa file đã chạy ở bất kỳ môi trường nào. Flyway lưu checksum và sẽ từ chối khởi động nếu file đã chạy bị đổi. Mọi thay đổi schema sau này là một file <code>V3__…</code> mới. (Ở bước 11 ta biến luật này thành một test.)'),

        h('3. Chuyện đã xảy ra: chỉ mục <code>lower(email)</code>'),
        p('Bản nháp đầu của tôi dùng <code>CREATE UNIQUE INDEX … ON app_user (lower(email))</code> để email không phân biệt hoa/thường. Nghe hợp lý, nhưng có lỗi thiết kế: truy vấn đăng nhập là <code>where email = ?</code>, và <strong>PostgreSQL không dùng chỉ mục biểu thức <code>lower(email)</code> cho điều kiện <code>email = ?</code></strong>. Cách đúng là:'),
        ol([
          'Chuẩn hoá email về chữ thường <em>trước khi lưu và trước khi tra cứu</em> (ở <code>User.normalizeEmail</code>);',
          'Ép bất biến đó ở CSDL bằng <code>CHECK (email = lower(email))</code>;',
          'Dùng chỉ mục unique <strong>thường</strong> trên <code>email</code>: dùng được cho cả ràng buộc duy nhất lẫn truy vấn tra cứu.',
        ]),

        h('4. Entity: không setter công khai'),
        file('step-02', 'src/main/java/com/acme/blog/user/User.java', { from: '@Entity', to: 'protected User()' }),
        file('step-02', 'src/main/java/com/acme/blog/user/User.java', { from: 'public User(String email', to: 'public UUID getId()' }),
        p('<code>Post</code> là entity quan trọng nhất: trạng thái chỉ đổi qua các phương thức mang tên nghiệp vụ, có khoá lạc quan, và thẻ được nạp theo lô:'),
        file('step-02', 'src/main/java/com/acme/blog/post/Post.java', { from: '@Entity', to: 'public Set<Tag> getTags()' }),
        ul([
          '<code>@GeneratedValue(strategy = UUID)</code> để Spring Data nhận biết entity mới (id null) và dùng <code>persist</code> thay vì <code>merge</code> (đỡ một truy vấn SELECT thừa).',
          '<code>updatable = false</code> cho <code>author</code>, <code>slug</code>, <code>createdAt</code>: Hibernate không bao giờ cập nhật chúng.',
          '<code>@Version Long version</code>: Hibernate tự tăng khi cập nhật và từ chối cập nhật dựa trên bản đã cũ.',
          '<code>@BatchSize(size = 50)</code> trên <code>tags</code>: liệt kê N bài thì thẻ nạp theo lô 50 bài một truy vấn thay vì N truy vấn (tránh N+1; bước 6 sẽ <em>đo</em> điều này).',
          '<code>getTags()</code> trả bản sao bất biến <code>Set.copyOf</code>: bên ngoài không sửa được tập thẻ của entity.',
          '<code>publish()</code> idempotent: gọi lần hai không đổi ngày đăng.',
        ]),
        file('step-02', 'src/main/java/com/acme/blog/tag/Tag.java', { from: 'protected Tag()', to: 'public UUID getId()' }),
        p('Các repository ở bước này rất mỏng:'),
        file('step-02', 'src/main/java/com/acme/blog/user/UserRepository.java'),

        h('5. Kiểm thử ràng buộc bằng SQL thuần'),
        p('Test này <strong>không đi qua code Java</strong> của ta: nó chứng minh CSDL tự bảo vệ dữ liệu dù ứng dụng có lỗi.'),
        file('step-02', 'src/test/java/com/acme/blog/persistence/SchemaConstraintsTest.java', { from: '@RepositoryTest', to: 'void unknownRoleIsRejected' }),
        file('step-02', 'src/test/java/com/acme/blog/persistence/SchemaConstraintsTest.java', { from: 'void deletingPostRemovesItsCommentsAndTagLinksButKeepsTheTag', to: '        assertThat(jdbc.queryForObject("select count(*) from tag", Integer.class)).isEqualTo(1);' }),
        file('step-02', 'src/test/java/com/acme/blog/support/RepositoryTest.java'),
        note('<code>replace = NONE</code> là quan trọng: nếu thiếu, <code>@DataJpaTest</code> thay PostgreSQL thật bằng một CSDL nhúng (H2) và toàn bộ lập luận của bước 1 sụp đổ mà không báo lỗi.'),

        h('6. Kiểm thử ánh xạ JPA, kể cả khoá lạc quan'),
        file('step-02', 'src/test/java/com/acme/blog/persistence/PersistenceMappingTest.java', { from: 'void versionStartsAtZeroAndIncrementsOnEachUpdate', to: '                .isInstanceOf(OptimisticLockingFailureException.class);' }),
        p('Test cuối là cách <strong>chứng minh khoá lạc quan hoạt động</strong>: ta giả lập "người khác" sửa bằng SQL thuần (tăng <code>version</code>), rồi bản "của tôi" (dựa trên dữ liệu cũ) bị từ chối với <code>OptimisticLockingFailureException</code>.'),
        code(J`
./mvnw verify
# Tests run: 17, Failures: 0, Errors: 0   BUILD SUCCESS
`, { lang: 'bash' }),
        note('Trong đầu ra bạn sẽ thấy nhiều dòng <code>ERROR: new row for relation "post" violates check constraint "ck_post_published_at"</code>. Đó là <strong>nhật ký của chính máy chủ PostgreSQL</strong> ghi lại những vi phạm mà test cố tình gây ra: bằng chứng ràng buộc đang hoạt động. Ta hạ mức log của PostgreSQL nhúng xuống WARN trong <code>application-test.yaml</code> cho đỡ ồn.'),

        h('7. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['Thiết kế sai: chỉ mục <code>lower(email)</code> không phục vụ truy vấn đăng nhập', 'Chỉ mục biểu thức chỉ dùng được khi truy vấn dùng đúng biểu thức đó', 'Email luôn chữ thường (code + <code>CHECK</code>) và chỉ mục unique thường'],
          ['Lỗi biên dịch trong test: tên lớp ngoại lệ gõ nhầm', 'Gõ vội', 'Trình biên dịch bắt ngay; đây là lý do ta chạy test sau mỗi thay đổi nhỏ'],
          ['Hàng loạt dòng <code>ERROR</code> trong log khi test chạy', 'Log của máy chủ PostgreSQL ghi lại vi phạm ràng buộc cố ý', 'Vô hại; hạ logger <code>EmbeddedPostgres</code> xuống WARN'],
        ]),

        h('8. Điểm kiểm tra'),
        ul([
          '17 test xanh; commit có tag <code>step-02</code>.',
          'Bạn giải thích được vì sao <code>replace = NONE</code> bắt buộc, và vì sao email phải chữ thường ở CSDL chứ không chỉ ở Java.',
          'Thử sửa tay <code>V1__init_schema.sql</code> rồi chạy ứng dụng với CSDL đã migrate: Flyway từ chối (checksum). Hoàn tác thay đổi.',
        ]),
      ],
      summary: [
        'Ràng buộc nằm ở CSDL (CHECK/UNIQUE/FK) là lớp bảo vệ không thể bỏ qua; Java validation chỉ để thông báo đẹp.',
        'Entity không setter công khai, có <code>@Version</code>, <code>@BatchSize</code> cho thẻ; <code>replace = NONE</code> giữ test trên PostgreSQL thật.',
        'Chỉ mục biểu thức <code>lower(email)</code> không dùng cho <code>email = ?</code>: chuẩn hoá chữ thường + <code>CHECK</code> + chỉ mục thường.',
      ],
      exercises: [
        { title: 'Thêm ràng buộc và test cho nó', desc: 'Thêm migration <code>V3</code> bắt buộc <code>display_name</code> không rỗng (<code>CHECK (length(btrim(display_name)) > 0)</code>) và viết test SQL thuần cho nó.', hint: 'Đừng sửa V1. Nếu dữ liệu cũ vi phạm thì sao? Hãy nghĩ về migration trên bảng đã có dữ liệu.' },
        { title: 'Chứng minh chỉ mục được dùng', desc: 'Chèn 50.000 người dùng giả rồi chạy <code>EXPLAIN</code> cho <code>where email = ?</code>. So sánh với phương án chỉ mục trên <code>lower(email)</code> (tạm tạo trong CSDL thử).', hint: 'Dùng <code>generate_series</code> để sinh dữ liệu giả.' },
        { title: 'Viết test khoá lạc quan của riêng bạn', desc: 'Không nhìn mã mẫu, viết test chứng minh hai phiên cùng sửa một bài thì phiên sau bị từ chối.', hint: 'Giả lập "người khác" bằng một câu SQL tăng <code>version</code>.' },
      ],
      quiz: [
        { q: 'Vì sao đặt ràng buộc <code>CHECK</code> ở CSDL khi đã validate ở Java?', options: ['Để chạy nhanh hơn', 'Code có thể có lỗi và có nhiều đường ghi dữ liệu; CSDL là nơi duy nhất không thể bị bỏ qua', 'Vì Hibernate yêu cầu', 'Không cần, chỉ để trang trí'], answer: 1, explain: 'Validation ở Java cho thông báo đẹp; CSDL cho sự đảm bảo.' },
        { q: 'Vì sao <code>SchemaConstraintsTest</code> dùng SQL thuần chứ không dùng entity?', options: ['SQL nhanh hơn', 'Để chứng minh CSDL tự bảo vệ dữ liệu độc lập với code Java', 'Entity không lưu được', 'Vì H2'], answer: 1, explain: 'Đi qua entity sẽ kiểm tra cả code Java, không chỉ ràng buộc.' },
        { q: 'Điều gì xảy ra nếu bạn sửa nội dung file migration <code>V1</code> đã chạy rồi khởi động ứng dụng với CSDL đó?', options: ['Không có gì', 'Flyway phát hiện checksum khác và từ chối khởi động', 'Flyway tự áp dụng thay đổi', 'CSDL bị xoá'], answer: 1, explain: 'Migration đã áp dụng là bất biến; thay đổi mới phải là file mới.' },
      ],
    },

    /* ═════════════════════════ BƯỚC 3 ═════════════════════════ */
    '78-3': {
      time: '120 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Thiết kế MỘT hợp đồng lỗi duy nhất theo RFC 9457 (Problem Details) cho toàn API',
        'Đảm bảo lỗi bất ngờ không bao giờ lộ stack trace, SQL hay tên bảng; chỉ trả mã lỗi để tra log',
        'Viết phân trang an toàn: kích thước có trần, sắp xếp theo danh sách trắng, thứ tự ổn định',
        'Dùng MockMvcTester của Spring 7 để khoá chặt hợp đồng lỗi bằng test',
      ],
      blocks: [
        where('step-03', 'Sau bước này: 34 test xanh.'),
        ...window.BLOG.handsOn('step-03'),

        h('1. Vì sao lỗi cần một hợp đồng?'),
        p('Client (và chính bạn lúc gỡ lỗi) cần biết <strong>hình dạng lỗi luôn giống nhau</strong>. Nếu mỗi nơi trả một kiểu (chuỗi thô, JSON tự chế, trang HTML mặc định của Spring), client không thể xử lý tổng quát. RFC 9457 định nghĩa <code>application/problem+json</code> với <code>type</code>, <code>title</code>, <code>status</code>, <code>detail</code>; ta thêm <code>code</code> (mã ngắn, ổn định cho máy đọc) và <code>errors</code> cho lỗi theo trường.'),
        code(J`
HTTP/1.1 400
Content-Type: application/problem+json

{ "type": "urn:blog-api:problem:validation-failed",
  "title": "Bad Request", "status": 400,
  "detail": "Dữ liệu gửi lên không hợp lệ.",
  "code": "validation-failed",
  "errors": [ { "field": "title", "message": "Tiêu đề không được để trống" } ] }
`, { lang: 'json', title: 'Hình dạng lỗi của Blog API' }),

        h('2. Mã lỗi có chủ đích: <code>ApiException</code>'),
        file('step-03', 'src/main/java/com/acme/blog/web/error/ApiException.java', { from: 'public class ApiException', to: 'public static ApiException badRequest' }),
        p('Các factory (<code>notFound</code>, <code>conflict</code>, <code>preconditionFailed</code>…) mỗi cái gắn một mã trạng thái HTTP và một <code>code</code> ổn định như <code>"post-not-found"</code>. Mã này là <strong>hợp đồng với client</strong>: thông điệp tiếng Việt có thể đổi, <code>code</code> thì không.'),

        h('3. Một nơi duy nhất quyết định hình dạng lỗi'),
        file('step-03', 'src/main/java/com/acme/blog/web/error/GlobalExceptionHandler.java'),
        h3('Những điểm cần đọc kỹ'),
        ul([
          '<strong>Lỗi bất ngờ (<code>Exception</code>) KHÔNG lộ chi tiết.</strong> Ta ghi đầy đủ vào log kèm một <code>errorId</code> ngẫu nhiên và chỉ trả <code>errorId</code> đó. Khi người dùng báo lỗi, bạn tra <code>errorId</code> trong log. Lộ <code>ex.getMessage()</code> là cách kinh điển để rò rỉ tên bảng, câu SQL, đường dẫn tệp.',
          '<strong>JSON hỏng</strong> cũng không trả thông điệp của bộ phân tích (có thể lộ tên lớp/cấu trúc nội bộ).',
          '<strong>Vi phạm ràng buộc CSDL</strong> thành 409 <code>data-conflict</code> chung chung (không có tên chỉ mục) và chi tiết chỉ vào log.',
          '<code>extends ResponseEntityExceptionHandler</code> giúp các lỗi chuẩn của Spring MVC (405, 415, 404…) cũng đi qua cùng khuôn. Ở bước 4 ta sẽ thấy cần ghi đè thêm.',
        ]),

        h('4. Phân trang an toàn'),
        p('Phân trang do client điều khiển là bề mặt tấn công: <code>size=1000000</code> làm cạn bộ nhớ, <code>sort=passwordHash</code> lộ cấu trúc, và sắp xếp theo cột không có chỉ mục làm chậm CSDL.'),
        file('step-03', 'src/main/java/com/acme/blog/web/PageRequests.java', { from: 'public static final int DEFAULT_SIZE', to: 'private static Sort parseSort' }),
        ul([
          '<strong><code>size</code> có trần</strong> (50) và giá trị sai bị <strong>từ chối bằng 400</strong> thay vì âm thầm "sửa hộ": client biết mình sai.',
          '<strong><code>sort</code> chỉ nhận trường trong danh sách trắng</strong>; mọi thứ khác (kể cả <code>title; drop table post</code>) bị từ chối.',
          '<strong>Luôn thêm <code>id</code> làm khoá sắp xếp phụ</strong>: nếu nhiều bài có cùng <code>publishedAt</code>, thứ tự sẽ không ổn định giữa các trang (bài bị lặp hoặc sót). Khoá phụ duy nhất sửa điều đó (bước 6 có test chứng minh).',
        ]),
        file('step-03', 'src/main/java/com/acme/blog/web/PageResponse.java'),
        note('Ta <strong>không</strong> trả thẳng <code>Page</code> của Spring Data: hợp đồng JSON của API không nên phụ thuộc vào cách thư viện tuần tự hoá một lớp nội bộ (và có thể đổi giữa các phiên bản).'),

        h('5. Test hợp đồng lỗi với MockMvcTester'),
        p('Test "lát cắt web" chỉ nạp controller giả và <code>GlobalExceptionHandler</code>: không CSDL, không bảo mật, chạy trong mili giây.'),
        file('step-03', 'src/test/java/com/acme/blog/web/fixture/ProblemFixtureController.java', { from: 'public record Payload', to: '    @GetMapping("/integrity")' }),
        file('step-03', 'src/test/java/com/acme/blog/web/ProblemDetailsTest.java', { from: '@WebMvcTest', to: 'void rateLimitCarriesRetryAfterHeader' }),
        file('step-03', 'src/test/java/com/acme/blog/web/ProblemDetailsTest.java', { from: 'void unexpectedErrorNeverLeaksInternalDetailsButReturnsAnErrorId', to: 'void unknownPathAlsoReturnsProblemJson' }),
        p('Controller giả ném <code>IllegalStateException("password=hunter2 jdbc:postgresql://db-noi-bo:5432/blog")</code> và test khẳng định phản hồi <strong>không chứa</strong> <code>hunter2</code>, <code>db-noi-bo</code>, <code>IllegalStateException</code>. Đây là cách biến "không rò rỉ" từ ý định thành một sự thật được kiểm chứng.'),
        h3('Kiểm thử phân trang'),
        file('step-03', 'src/test/java/com/acme/blog/web/PageRequestsTest.java', { from: 'void alwaysAddsIdAsATieBreakerForStablePaging', to: 'void rejectsSizeAboveTheCap' }),

        h('6. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['Lỗi biên dịch: <code>cannot find symbol getResponse()</code>', '<code>mvc.get().uri(..)</code> trả về <strong>bộ dựng request</strong> (dùng thẳng trong <code>assertThat</code> thì tự thực thi), chưa phải kết quả', 'Gọi <code>.exchange()</code> để lấy <code>MvcTestResult</code> khi cần đọc thân phản hồi'],
          ['Lỗi biên dịch: <code>unreported exception UnsupportedEncodingException</code>', '<code>getContentAsString()</code> khai báo ngoại lệ kiểm tra', 'Thêm <code>throws Exception</code> cho phương thức test'],
          ['Test lỗi dù phản hồi thật đã đúng', 'Gọi <code>toString()</code> trên mảng JSON làm tiếng Việt bị thoát thành <code>\\uXXXX</code>', 'Dùng <code>.extractingPath(..).asArray().containsExactly(..)</code> so sánh giá trị thật'],
        ]),

        h('7. Điểm kiểm tra'),
        ul([
          '34 test xanh; tag <code>step-03</code>.',
          'Bạn giải thích được vì sao lỗi 500 trả <code>errorId</code> thay vì thông điệp ngoại lệ.',
          'Bạn giải thích được vì sao <code>size</code> sai bị từ chối thay vì bị cắt về mức tối đa.',
        ]),
      ],
      summary: [
        'MỘT hợp đồng lỗi theo RFC 9457 + <code>code</code> ổn định; lỗi bất ngờ chỉ trả <code>errorId</code> còn chi tiết vào log.',
        'Phân trang an toàn: <code>size</code> có trần, <code>sort</code> theo danh sách trắng, khoá phụ <code>id</code>, giá trị sai bị từ chối.',
        '<code>MockMvcTester</code>: dùng <code>.exchange()</code> để đọc phản hồi; test lát cắt web khoá hợp đồng lỗi và chống rò rỉ.',
      ],
      exercises: [
        { title: 'Thêm lỗi nghiệp vụ mới', desc: 'Thêm <code>ApiException.gone(...)</code> (410) và một endpoint giả trong controller test; viết test chứng minh nó đi qua cùng khuôn và có <code>code</code> riêng.', hint: 'Đừng quên <code>Content-Type: application/problem+json</code>.' },
        { title: 'Tìm thêm một cách rò rỉ', desc: 'Liệt kê 3 cách khác một API Spring có thể vô tình lộ chi tiết nội bộ (gợi ý: trang lỗi mặc định, header <code>Server</code>, thông báo validation). Viết test cho một cách.', hint: 'Cấu hình <code>server.error.include-*</code> là một ứng viên (xem bước 10).' },
        { title: 'Phá rồi sửa', desc: 'Cố ý bỏ khoá phụ <code>id</code> khỏi <code>PageRequests</code>. Tạo 9 bản ghi cùng ngày đăng và duyệt 3 trang. Quan sát điều gì xảy ra?', hint: 'Bước 6 có test chứng minh, hãy tự thử trước.' },
      ],
      quiz: [
        { q: 'Vì sao trả <code>errorId</code> thay vì <code>ex.getMessage()</code> cho lỗi 500?', options: ['Ngắn hơn', 'Thông điệp ngoại lệ có thể chứa SQL, tên bảng, đường dẫn: rò rỉ; errorId cho phép tra log mà không lộ gì', 'Spring yêu cầu', 'Để tiết kiệm băng thông'], answer: 1, explain: 'Chi tiết kỹ thuật chỉ nên nằm trong log phía server.' },
        { q: 'Vì sao luôn thêm <code>id</code> vào khoá sắp xếp?', options: ['Để nhanh hơn', 'Khi nhiều dòng bằng nhau ở khoá chính, thứ tự không xác định và các trang có thể lặp hoặc sót dòng; id tạo thứ tự toàn phần', 'Vì JPA bắt buộc', 'Để giảm bộ nhớ'], answer: 1, explain: 'Thứ tự không toàn phần làm phân trang không ổn định.' },
        { q: '<code>size</code> vượt trần nên phản hồi thế nào?', options: ['Âm thầm cắt về mức tối đa', 'Từ chối bằng 400 để client biết mình sai và hợp đồng rõ ràng', 'Bỏ qua và dùng mặc định', 'Trả 500'], answer: 1, explain: 'Âm thầm "sửa hộ" giấu lỗi của client.' },
      ],
    },

  });
})();
