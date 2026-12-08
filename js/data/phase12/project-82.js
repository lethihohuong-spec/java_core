(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;
  // Không viết được dấu huyền trong template literal: dùng §§§ rồi đổi lại.
  const md = (s) => s.replace(/§§§/g, '```');

  Object.assign(window.LESSONS, {

    /* ───────────────────────── DỰ ÁN 5 (bài 82) ───────────────────────── */
    82: {
      time: '12–20 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Biến một dự án thành repository GitHub chuyên nghiệp: README chạy được trong 5 phút, giấy phép, tài liệu cộng đồng, lịch sử sạch',
        'Sinh, kiểm tra và công bố tài liệu OpenAPI từ code, để hợp đồng API không lệch khỏi thực tế',
        'Dựng pipeline CI/CD hoàn chỉnh: build + test, quét bảo mật (CodeQL, dependency review, Dependabot), phát hành image kèm attestation',
        'Bảo vệ nhánh chính và kho bí mật; tự đánh giá bằng mắt người lạ',
      ],
      blocks: [
        note('Bài này gom mọi thứ "xung quanh code" biến dự án thành một sản phẩm người khác tin tưởng được. Dữ liệu về GitHub và springdoc lấy từ tài liệu chính thức tôi đọc ngày 2026-12-08; nhiều trang dài bị cắt nên tôi đánh dấu <strong>[chưa xác nhận]</strong> ở những chỗ chỉ có bản tóm tắt. Phiên bản action và các tuỳ chọn thay đổi nhanh: <strong>đối chiếu tài liệu hiện hành</strong> và <strong>ghim action theo commit SHA</strong> (bài 66). Tính năng nào có sẵn cho repo của bạn còn phụ thuộc loại tài khoản và loại repo (công khai/riêng tư): kiểm tra trong <em>Settings</em> của chính bạn.'),

        h('1. Đề bài'),
        p('Chọn <strong>một</strong> trong các dự án bạn đã làm (78–81 hoặc dự án cuối của các giai đoạn trước) và đưa lên GitHub thành <strong>repository công khai</strong> đạt chuẩn "người lạ mở ra hiểu và chạy được trong 5 phút, tin được trong 15 phút". Sản phẩm gồm: repo sạch, README, giấy phép, tài liệu cộng đồng, OpenAPI được kiểm soát, CI/CD, quét bảo mật, bảo vệ nhánh, một bản phát hành có gắn thẻ kèm image trên GHCR.'),
        warn('<strong>Đẩy mã lên repo công khai là hành động khó hoàn tác:</strong> nội dung có thể bị sao chép, lập chỉ mục và lưu cache dù bạn xoá sau đó. Vì vậy phải <strong>rà soát bí mật và dữ liệu cá nhân TRƯỚC khi đẩy</strong> (mục 2), không sau. Nếu một bí mật đã từng được commit, <em>coi nó đã lộ</em>: thu hồi/xoay khoá ngay, đừng chỉ dựa vào việc viết lại lịch sử.'),

        h('2. Rà soát trước khi công khai'),
        table(['Kiểm tra', 'Cách làm'], [
          ['<strong>Bí mật trong lịch sử</strong>', 'Duyệt <code>git log -p</code> tìm khoá API, mật khẩu, token, chuỗi kết nối, khoá riêng tư; kiểm tra cả các nhánh và tag; dùng thêm công cụ quét bí mật (ví dụ gitleaks, trufflehog: kiến thức chung, tôi chưa tra tài liệu chúng)'],
          ['<strong>Tệp không nên có</strong>', '<code>.env</code>, <code>*.pem</code>, <code>*.jks</code>, dump CSDL, tệp cấu hình IDE cá nhân, <code>target/</code>, log, dữ liệu mẫu có thông tin thật; hoàn thiện <code>.gitignore</code> trước commit đầu tiên'],
          ['<strong>Cấu hình mẫu</strong>', 'Cung cấp <code>.env.example</code>/<code>application-example.yml</code> với giá trị giả có ghi chú; mọi bí mật thật đến từ biến môi trường (bài 32, 66)'],
          ['<strong>Dữ liệu cá nhân</strong>', 'Dữ liệu mẫu/seed hoàn toàn giả; không có email, tên, số điện thoại thật; ảnh chụp màn hình không lộ tên miền nội bộ hay dữ liệu thật'],
          ['<strong>Nội dung bên thứ ba</strong>', 'Không đưa mã/dữ liệu/tài liệu có bản quyền của bên khác vào repo; ghi nguồn và giấy phép của thứ bạn dùng lại'],
          ['<strong>Lịch sử commit</strong>', 'Thông điệp có nghĩa; không có commit "fix", "wip" hàng loạt che mất ý định. Gom lại (squash) <em>trước khi công khai lần đầu</em> là chấp nhận được; sau khi công khai thì không viết lại lịch sử nhánh chính'],
          ['<strong>Khoá và token đã dùng</strong>', 'Nếu bất kỳ khoá thật nào từng nằm trong repo/lịch sử: <strong>thu hồi và cấp mới</strong>'],
        ]),
        ul([
          '<strong>Secret scanning</strong> chạy miễn phí tự động trên repo công khai (theo tài liệu GitHub), quét toàn bộ lịch sử Git trên mọi nhánh cùng issue/PR/discussion/wiki; bí mật của một số đối tác được báo cho nhà cung cấp thay vì hiện trong cảnh báo của bạn. <strong>Push protection cho người dùng</strong> mặc định bật trên GitHub.com và chặn bạn đẩy bí mật lên repo công khai; push protection <em>cấp repo</em> cần GitHub Secret Protection và mặc định tắt. Đừng coi đó là lý do để lơ là việc rà soát: chúng chỉ nhận ra các <em>mẫu</em> đã biết.',
        ]),

        h('3. README: trang bìa của dự án'),
        p('Theo tài liệu GitHub, README được tìm trong thư mục ẩn <code>.github</code>, thư mục gốc hoặc <code>docs</code> (ưu tiên theo thứ tự đó); nội dung quá 500 KiB bị cắt. Một README điển hình trả lời: dự án làm gì, vì sao hữu ích, bắt đầu thế nào, tìm trợ giúp ở đâu, ai duy trì/đóng góp. Tài liệu cũng khuyên README chỉ nên chứa những gì cần để bắt đầu và đóng góp; phần dài hơn đặt ở <code>docs/</code>/wiki.'),
        ul([
          '<strong>Liên kết tương đối</strong> (<code>docs/CONTRIBUTING.md</code>, <code>/docs/adr/</code>): GitHub viết lại theo nhánh và chúng không hỏng trong bản sao; văn bản liên kết phải nằm trên một dòng.',
          '<strong>Mục lục tự sinh:</strong> mọi tệp Markdown được kết xuất đều có "Outline" ở góc trang; mỗi tiêu đề có neo tự động: không cần tự viết mục lục.',
          '<strong>Sơ đồ bằng Mermaid</strong> hiển thị ngay trên GitHub (trong tệp Markdown, issue, PR, wiki, discussion): dùng khối mã có định danh <code>mermaid</code>. Sơ đồ kiến trúc dưới dạng văn bản nằm trong Git và <em>review được</em> như code, tốt hơn ảnh chụp màn hình. Tài liệu cảnh báo plugin Mermaid bên thứ ba có thể gây lỗi.',
          '<strong>Badge trạng thái workflow:</strong> <code>https://github.com/OWNER/REPO/actions/workflows/TÊN-FILE.yml/badge.svg</code> (có thể thêm <code>?branch=…</code>, <code>?event=push</code>); mặc định hiện nhánh mặc định. Badge của repo riêng tư không truy cập được từ bên ngoài.',
          '<strong>Phần quan trọng nhất là "Chạy trong 5 phút"</strong> chỉ gồm lệnh sao chép/chạy được nguyên văn, kèm điều kiện tiên quyết (Docker, JDK). Đây là phần người đánh giá thử đầu tiên: nếu nó hỏng thì họ không đọc tiếp.',
        ]),
        code(md(J`
# DocChat — hỏi đáp trên tài liệu riêng (Spring Boot 4 · Java 25)

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
[![CodeQL](https://github.com/OWNER/REPO/actions/workflows/codeql.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> Một câu: ứng dụng làm gì, cho ai, khác gì. (ví dụ: "RAG đa tenant, trích dẫn kiểm chứng được, không rò rỉ giữa tổ chức")

![Demo](docs/images/demo.gif)

## Chạy trong 5 phút

Yêu cầu: Docker 27+ (hoặc phiên bản bạn đã thử), cổng 8080 và 5432 rảnh.

§§§bash
git clone https://github.com/OWNER/REPO.git && cd REPO
cp .env.example .env            # giá trị mẫu cho môi trường học; KHÔNG dùng cho production
docker compose up -d --wait
curl -s http://localhost:8080/actuator/health
# Tài liệu API: http://localhost:8080/swagger-ui.html
§§§

## Kiến trúc

§§§mermaid
flowchart LR
  Client --> API[API (Spring Boot)]
  API --> DB[(PostgreSQL + pgvector)]
  API --> Kafka[[Kafka]]
  Kafka --> Worker[Ingestion worker]
§§§

Lý do các quyết định chính: xem [docs/adr](docs/adr/) (ví dụ [ADR-0002: modular monolith](docs/adr/0002-modulith.md)).

## Công nghệ
Java 25 · Spring Boot 4 · PostgreSQL · Flyway · Testcontainers · Docker · GitHub Actions

## Phát triển
- Chạy test: ./mvnw verify  (cần Docker cho Testcontainers)
- Cấu trúc thư mục, quy ước: [CONTRIBUTING.md](CONTRIBUTING.md)
- Bảo mật & báo lỗ hổng: [SECURITY.md](SECURITY.md)

## Giới hạn đã biết và điều tôi sẽ làm khác đi
(Trung thực: danh sách này làm repo đáng tin hơn, không kém đi.)

## Giấy phép
MIT — xem [LICENSE](LICENSE).
`), { lang: 'text', title: 'README.md (khung gợi ý)' }),
        tip('Mục "Giới hạn đã biết và điều tôi sẽ làm khác đi" là thứ phân biệt hồ sơ của người hiểu việc: nó cho thấy bạn nhìn thấy được điểm yếu của chính mình (và đã đo, bài 75), thay vì khoe một hệ thống "hoàn hảo".'),

        h('4. Giấy phép và tài liệu cộng đồng'),
        table(['Tệp', 'Vị trí được GitHub nhận', 'Ghi chú'], [
          ['<code>LICENSE</code> (<code>.txt</code>, <code>.md</code>, <code>.rst</code>)', 'Thư mục gốc repo', 'Không thể có giấy phép mặc định ở repo <code>.github</code>: mỗi repo phải có LICENSE riêng. GitHub nhận diện bằng Licensee, so với một danh sách ngắn các giấy phép đã biết: <strong>giữ tệp LICENSE đơn giản</strong> (nguyên văn), điều gì phức tạp thì ghi trong README'],
          ['<code>CONTRIBUTING.md</code>', 'Gốc, <code>docs/</code> hoặc <code>.github/</code> (ưu tiên <code>.github</code>, rồi gốc, rồi <code>docs</code>)', 'GitHub liên kết nó khi mở issue/PR; nêu cách chạy test, quy ước commit/nhánh, cách gửi PR'],
          ['<code>CODE_OF_CONDUCT.md</code>', 'Gốc, <code>docs/</code> hoặc <code>.github/</code>', 'Có thể thêm từ mẫu của GitHub; hồ sơ cộng đồng chỉ tính khi tệp không rỗng'],
          ['<code>SECURITY.md</code>', 'Gốc, <code>docs/</code> hoặc <code>.github/</code>', 'Nêu phiên bản nào được hỗ trợ và <strong>cách báo lỗ hổng riêng tư</strong> (không qua issue công khai)'],
          ['Mẫu issue (<code>.md</code> hoặc form <code>.yml</code>)', '<code>.github/ISSUE_TEMPLATE/</code> (nhánh mặc định)', 'Tính vào hồ sơ cộng đồng khi có <code>name:</code> + <code>about:</code> (md) hoặc <code>name:</code> + <code>description:</code> (form); nhãn khai báo trong mẫu phải tồn tại sẵn; <code>config.yml</code> tuỳ biến bộ chọn'],
          ['Mẫu PR (<code>pull_request_template.md</code>)', 'Gốc, <code>docs/</code> hoặc <code>.github/</code>', 'Checklist: test đã thêm, tài liệu, thay đổi phá vỡ'],
        ]),
        ul([
          '<strong>Chọn giấy phép là quyết định của bạn</strong> (đây không phải tư vấn pháp lý). Theo tài liệu GitHub: <em>không có giấy phép thì luật bản quyền mặc định được áp dụng</em>: tác giả giữ mọi quyền và không ai được tái tạo, phân phối hay làm tác phẩm phái sinh; người dùng GitHub vẫn xem và fork được theo Điều khoản Dịch vụ. Với dự án portfolio muốn người khác dùng lại, các giấy phép phổ biến như MIT hoặc Apache-2.0 thường được chọn; đọc kỹ điều khoản và các phụ thuộc bạn dùng có yêu cầu gì (ví dụ giấy phép copyleft) trước khi quyết.',
          '<strong>Repo <code>.github</code> mặc định</strong> (công khai, đặt tên <code>.github</code>) cho phép chia sẻ CODE_OF_CONDUCT, CONTRIBUTING, SECURITY, mẫu issue/PR cho mọi repo của tài khoản chưa có tệp riêng: hữu ích khi bạn có nhiều repo portfolio. Nếu repo có mẫu issue hợp lệ riêng thì <em>không</em> dùng mẫu mặc định.',
          'Kiểm tra tiến độ ở tab <em>Insights → Community standards</em> (hồ sơ cộng đồng) [tên menu có thể đổi: kiểm tra trên giao diện của bạn].',
        ]),

        h('5. OpenAPI: hợp đồng API sinh từ code và được kiểm soát'),
        h3('5.1. springdoc cho Spring Boot 4'),
        table(['Spring Boot', 'springdoc-openapi', 'Ghi chú'], [
          ['<strong>4.x</strong>', '<strong>3.x</strong> (bản mới nhất tôi thấy: <strong>3.2.1</strong>; ví dụ trong README còn ghi 3.2.0)', 'Từ 3.2.1 chạy trên <strong>Jackson 3</strong>'],
          ['3.x', '2.x (2.10.1 là bản cuối tôi thấy)', 'Dòng cũ cho Boot 3'],
          ['2.x và 1.x', '1.8.0', 'Đã hết hỗ trợ mã nguồn mở'],
        ]),
        code(J`
<dependency>
  <groupId>org.springdoc</groupId>
  <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>     <!-- Swagger UI + API docs (MVC). Chỉ cần JSON/YAML: ...-webmvc-api -->
  <version>3.2.1</version>                                         <!-- kiểm tra phiên bản mới nhất khi bạn làm -->
</dependency>
`, { lang: 'xml' }),
        ul([
          '<strong>URL mặc định:</strong> giao diện <code>/swagger-ui.html</code>, JSON <code>/v3/api-docs</code>, YAML <code>/v3/api-docs.yaml</code>. Đổi bằng <code>springdoc.swagger-ui.path</code> và <code>springdoc.api-docs.path</code>; tắt bằng <code>springdoc.api-docs.enabled=false</code> và <code>springdoc.swagger-ui.enabled=false</code>.',
          '<strong>Giới hạn phạm vi:</strong> <code>springdoc.packagesToScan</code> và <code>springdoc.pathsToMatch</code> (tài liệu viết camelCase; dạng kebab-case có lẽ cũng được nhờ relaxed binding nhưng tôi chưa xác nhận); <code>@Hidden</code> ẩn endpoint. <strong>Đừng để endpoint quản trị nội bộ lọt vào tài liệu công khai.</strong>',
          '<strong>Phía sau proxy</strong> nhớ cấu hình header chuyển tiếp để URL trong tài liệu đúng (<code>server.forward-headers-strategy=framework</code>; trang springdoc ghi với Boot 4.2 dùng <code>server.request.header.forwarded.strategy=framework</code>: bài 69).',
          '<strong>Phiên bản đặc tả:</strong> OpenAPI Specification mới nhất tôi thấy là <strong>3.2.1</strong> (10/09/2026), nhưng README springdoc chỉ ghi hỗ trợ <strong>OpenAPI 3.0 và 3.1</strong>: tệp sinh ra sẽ ở 3.0/3.1; công cụ của bạn (lint, sinh client) phải đọc được phiên bản đó.',
          '<strong>Tài liệu hoá lỗi và bảo mật:</strong> khai báo scheme JWT bearer (springdoc cho phép dùng <code>@OpenAPIDefinition</code> + <code>@SecurityScheme</code> trong một Spring bean hoặc bean <code>OpenAPI</code>; tên gói annotation Swagger thường là <code>io.swagger.v3.oas.annotations</code> nhưng tôi <em>chưa xác nhận từ tài liệu đã đọc</em>, hãy kiểm tra); mô tả các mã lỗi bằng schema Problem Details (bài 34); thêm ví dụ giá trị vào schema; <code>@Operation(summary=…)</code> vừa đủ: để tên DTO/phương thức tự nói, đừng rải annotation đến mức che mất code.',
        ]),
        code(J`
// Khai báo bảo mật JWT bearer cho tài liệu (dạng thường gặp; kiểm tra tên annotation trong tài liệu springdoc/Swagger phiên bản bạn dùng)
@Configuration
@OpenAPIDefinition(info = @Info(title = "DocChat API", version = "1.0.0", description = "Hỏi đáp trên tài liệu riêng"))
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
class OpenApiConfig { }
`),
        h3('5.2. Giữ hợp đồng không lệch: commit tệp OpenAPI và kiểm tra trong CI'),
        p('Tài liệu sinh động tại <code>/v3/api-docs</code> luôn đúng với code nhưng <strong>không ai review được thay đổi</strong>. Cách tốt: sinh tệp <code>docs/openapi.yaml</code>, <strong>commit nó vào Git</strong>, và để CI báo lỗi khi tệp commit lệch với code. Mọi thay đổi API thành ra thay đổi nhìn thấy được trong PR.'),
        code(J`
// Test sinh/kiểm tra hợp đồng: không phụ thuộc plugin Maven (toạ độ plugin springdoc tôi chưa xác nhận)
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class OpenApiContractTest {

    @Autowired MockMvc mvc;

    @Test
    void committedOpenApiMatchesCode() throws Exception {
        String generated = mvc.perform(get("/v3/api-docs.yaml"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        Path committed = Path.of("docs/openapi.yaml");
        if (Boolean.getBoolean("openapi.update")) {                       // ./mvnw test -Dopenapi.update=true để cập nhật có chủ đích
            Files.writeString(committed, generated);
            return;
        }
        assertThat(generated).isEqualToIgnoringNewLines(Files.readString(committed));   // lệch → PR phải sửa tệp (và người review thấy thay đổi)
    }
}
`),
        ul([
          'Tên chú thích kiểm thử (<code>@AutoConfigureMockMvc</code>, <code>MockMvc</code> hay <code>MockMvcTester</code>/<code>RestTestClient</code>) tuỳ phiên bản Boot 4 (bài 59): chỉnh theo dự án của bạn. Đảm bảo chuỗi YAML <em>ổn định</em> (thứ tự khoá) để không báo lệch giả.',
          '<strong>Phát hiện thay đổi phá vỡ:</strong> so sánh <code>docs/openapi.yaml</code> của PR với nhánh chính. Công cụ như <strong>vacuum</strong> có lệnh <code>change-detection</code> trong danh sách lệnh của nó; chi tiết cài đặt/chạy tôi chưa đọc. Nếu không dùng công cụ, tối thiểu reviewer phải đọc phần diff của tệp OpenAPI.',
          'springdoc cũng có <strong>Maven plugin</strong> sinh tệp lúc build (ghi trong tài liệu, mục 7.1 của trang chính; <em>toạ độ, phiên bản, cấu hình tôi chưa đọc</em>, xem springdoc.org/plugins.html). Cách dùng test như trên là lựa chọn không phụ thuộc plugin.',
          '<strong>API versioning của Spring Framework 7</strong> (<code>ApiVersionConfigurer</code>, thuộc tính <code>version</code> trên mapping) chỉ có bản tóm tắt trong báo cáo tôi nhận, và tôi <em>chưa xác nhận</em> springdoc 3.x hiểu thuộc tính <code>version</code> mới. Nếu dùng, kiểm tra OpenAPI sinh ra có phản ánh đúng các phiên bản không.',
        ]),
        h3('5.3. Lint hợp đồng'),
        table(['Công cụ', 'Là gì', 'Chạy thế nào (theo tài liệu/README)'], [
          ['<strong>Spectral</strong> (Stoplight)', 'Linter JSON/YAML theo bộ luật, hỗ trợ OpenAPI (README ghi v2, v3.0, v3.1 và 3.2 ở một chỗ khác)', '<code>npm install -g @stoplight/spectral-cli</code>; tạo <code>.spectral.yaml</code> với <code>extends: ["spectral:oas"]</code>; <code>spectral lint docs/openapi.yaml</code>. Docker: <code>stoplight/spectral</code>. Có GitHub Action <code>stoplightio/spectral-action</code>. Có thể tắt telemetry bằng <code>DO_NOT_TRACK=1</code>'],
          ['<strong>vacuum</strong> (quobix)', 'Linter OpenAPI/AsyncAPI/JSON Schema viết bằng Go, nhanh; có ruleset OWASP; lệnh <code>lint</code>, <code>report</code>, <code>change-detection</code>…', 'Có GitHub Action; trang cài đặt/khởi động tôi chưa đọc: xem tài liệu của họ'],
        ]),
        h3('5.4. Sinh mã từ hợp đồng (contract-first, tuỳ chọn)'),
        ul([
          '<strong>OpenAPI Generator</strong> (<code>org.openapitools:openapi-generator-maven-plugin</code>) có generator <code>spring</code> (sinh server stub) và client; Docker: <code>openapitools/openapi-generator-cli</code>. README ghi bản master 7.29.0 nhưng một chỗ khác ghi bản ổn định mới nhất 7.28.0: <em>kiểm tra Maven Central</em>. Tuỳ chọn <code>interfaceOnly</code> tôi chưa xác nhận; liệt kê tuỳ chọn bằng <code>config-help -g spring</code>. Hỗ trợ OpenAPI 3.1/3.2 chưa xác nhận.',
          '<strong>Chọn hướng nào?</strong> Code-first (springdoc, như trên) đơn giản và đủ cho API do bạn sở hữu cả hai phía; contract-first hợp khi nhiều nhóm thoả thuận hợp đồng trước (kết hợp với contract test, bài 60). Đừng làm cả hai cho cùng một API.',
        ]),
        h3('5.5. Công bố tài liệu'),
        ul([
          'Cách đơn giản: README liên kết tới <code>docs/openapi.yaml</code> (GitHub hiển thị YAML) và hướng dẫn chạy Swagger UI cục bộ qua Compose.',
          '<strong>GitHub Pages</strong> (miễn phí cho repo công khai) để công bố bản kết xuất tĩnh: dùng workflow riêng với <code>actions/configure-pages@v5</code>, <code>actions/upload-pages-artifact@v4</code>, <code>actions/deploy-pages@v4</code>, quyền <code>pages: write</code> + <code>id-token: write</code> (và <code>contents: read</code>), <code>environment: github-pages</code>; phải đặt nguồn xuất bản là "GitHub Actions" trong Settings (trang hướng dẫn riêng, tôi chưa đọc). Phần <em>kết xuất YAML thành trang HTML tĩnh</em> cần một công cụ (Swagger UI dist, Redoc…): tôi chưa tra cứu, hãy chọn và kiểm tra giấy phép/cách dùng. Artifact Pages phải là một gzip chứa một tar, dưới 10 GB, không có symlink/hardlink.',
          '<strong>Đừng công bố tài liệu của hệ thống nội bộ ra Internet</strong> mà chưa xem endpoint nào bị phơi (mô tả API là bản đồ cho kẻ tấn công): chỉ công bố những gì thật sự là API công khai.',
        ]),

        h('6. CI/CD'),
        p('Dựa trên bài 66: ở đây gom thành các workflow nhỏ, mỗi cái một mục đích, <strong>quyền tối thiểu</strong> ở mức workflow, và <strong>tên job duy nhất</strong> giữa các workflow (tài liệu GitHub lưu ý tên job trùng khiến kết quả kiểm tra bắt buộc bị mơ hồ).'),
        warn('<strong>Phiên bản action:</strong> các tag tôi thấy trong tài liệu hôm nay: <code>actions/checkout@v6</code>, <code>github/codeql-action/*@v4</code>, <code>actions/dependency-review-action@v5</code>, <code>actions/attest@v4</code>, <code>actions/configure-pages@v5</code>, <code>actions/upload-pages-artifact@v4</code>, <code>actions/deploy-pages@v4</code>. Chúng thay đổi và tài liệu có chỗ không nhất quán (bài 66). <strong>Hãy ghim theo commit SHA kèm chú thích tag</strong> và để Dependabot cập nhật.'),
        h3('6.1. ci.yml: build + test'),
        code(J`
name: CI
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read                          # quyền tối thiểu cho cả workflow

concurrency:
  group: ci-§{{ github.workflow }}-§{{ github.ref }}
  cancel-in-progress: true

jobs:
  build-test:                             # TÊN JOB DUY NHẤT trong toàn repo (dùng làm "required check")
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@<SHA>      # v6 — ghim SHA
      - uses: actions/setup-java@<SHA>    # xem bài 66: tag trong tài liệu không nhất quán
        with:
          distribution: temurin
          java-version: '25'
          cache: maven
      - name: Build & test (Testcontainers cần Docker, có sẵn trên runner Ubuntu)
        run: ./mvnw -B verify
      - name: Upload test reports
        if: failure()
        uses: actions/upload-artifact@<SHA>
        with:
          name: surefire-reports
          path: target/surefire-reports
`, { lang: 'yaml', title: '.github/workflows/ci.yml' }),
        h3('6.2. CodeQL: quét mã nguồn'),
        ul([
          'Mã định danh ngôn ngữ cho Java/Kotlin là <code>java-kotlin</code> (hoặc <code>java</code>/<code>kotlin</code>). Trang CodeQL ghi Java <strong>7 đến 26</strong> được phân tích, tính năng chuẩn của Java 8–26 được hiểu, nhưng <strong>tính năng preview/incubator không được hỗ trợ</strong>: nếu code bạn bật tính năng preview của Java thì CodeQL có thể không hiểu phần đó.',
          '<strong>Chế độ build cho Java:</strong> <code>none</code> (không cần build, mặc định cho repo chỉ có Java; có thể kém chính xác nếu mã sinh ra lúc build), <code>autobuild</code> (tìm Gradle, rồi Maven, rồi Ant; có cả hai thì Gradle thắng) hoặc <code>manual</code>. Kotlin chỉ hỗ trợ <code>autobuild</code>/<code>manual</code>; nếu có Kotlin, thiết lập mặc định dùng <code>autobuild</code>.',
          '<strong>Bộ truy vấn:</strong> <code>default</code> (chính xác cao, chạy mặc định), <code>security-extended</code> (thêm truy vấn độ chính xác/mức nghiêm trọng thấp hơn), <code>security-and-quality</code> (thêm bảo trì/độ tin cậy; qua thiết lập nâng cao). <strong>Điều kiện:</strong> thiết lập nâng cao cần GitHub Actions bật và repo công khai (hoặc có GitHub Code Security).',
        ]),
        code(J`
name: CodeQL
on:
  push:
    branches: [main]
  pull_request:
  schedule:
    - cron: '17 3 * * 1'                  # hằng tuần: phát hiện lỗ hổng mới trong truy vấn

permissions:
  contents: read

jobs:
  codeql-analyze:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: write              # ghi kết quả quét [tài liệu: từ bản tóm tắt, kiểm chứng]
    steps:
      - uses: actions/checkout@<SHA>
      - uses: actions/setup-java@<SHA>
        with: { distribution: temurin, java-version: '25' }
      - uses: github/codeql-action/init@<SHA>        # v4
        with:
          languages: java-kotlin
          build-mode: none
          queries: security-extended
      - uses: github/codeql-action/analyze@<SHA>     # v4
`, { lang: 'yaml', title: '.github/workflows/codeql.yml' }),
        h3('6.3. Dependency review và Dependabot'),
        code(J`
name: Dependency Review
on: [pull_request]
permissions:
  contents: read
jobs:
  dependency-review:                      # chỉ cho repo công khai (hoặc có GitHub Advanced Security)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<SHA>
      - uses: actions/dependency-review-action@<SHA>      # v5
        with:
          fail-on-severity: high          # mặc định là low; chọn có chủ đích
`, { lang: 'yaml', title: '.github/workflows/dependency-review.yml' }),
        code(J`
# .github/dependabot.yml  — cập nhật phiên bản; các giá trị ecosystem dưới đây từ bản tóm tắt tài liệu [kiểm chứng]
version: 2
updates:
  - package-ecosystem: "maven"
    directory: "/"
    schedule:
      interval: "weekly"
  - package-ecosystem: "github-actions"        # cập nhật các tham chiếu 'uses:' trong workflow
    directory: "/"
    schedule:
      interval: "weekly"
  - package-ecosystem: "docker"
    directory: "/"
    schedule:
      interval: "weekly"
`, { lang: 'yaml' }),
        ul([
          '<strong>Dependabot alerts</strong> theo dõi nhánh mặc định và báo khi có advisory mới (chỉ advisory do GitHub xem xét; kho lưu trữ đã archive không được quét; với GitHub Actions chỉ các action có phiên bản semver). <strong>Security updates</strong> (cần dependency graph + alerts) mở PR cho mọi cảnh báo có bản vá. <strong>Version updates</strong> bật bằng cách commit <code>dependabot.yml</code> (khoá bắt buộc: <code>version: 2</code>, <code>updates</code>, <code>package-ecosystem</code>, <code>directory</code>, <code>schedule.interval</code>); khoảng nghỉ mặc định của version updates là 3 ngày, không áp dụng cho security updates.',
          '<strong>Đừng gộp tự động PR phụ thuộc mà không có test xanh;</strong> yêu cầu CI xanh (mục 7) để Dependabot PR được kiểm chứng như mọi PR.',
        ]),
        h3('6.4. Phát hành: tag → image trên GHCR → attestation → bản phát hành'),
        ul([
          '<strong>Releases dựa trên Git tag</strong>; chỉ người có quyền ghi quản lý được; GitHub tự thêm tệp nguồn zip/tar; mỗi release tối đa 1000 asset, mỗi tệp dưới 2 GiB.',
          '<strong>Ghi chú tự sinh:</strong> nút "Generate release notes" liệt kê PR đã gộp và người đóng góp; phân nhóm bằng <code>.github/release.yml</code> (<code>changelog.categories[*].title</code> + <code>labels</code>, <code>exclude.labels</code>…). Hãy gắn nhãn PR (<code>enhancement</code>, <code>breaking-change</code>, <code>dependencies</code>…) để bản ghi chú có nghĩa.',
          '<strong>GHCR:</strong> tên <code>ghcr.io/NAMESPACE/IMAGE:TAG</code>; <strong>lần đầu xuất bản mặc định riêng tư</strong>, đổi visibility trong cài đặt gói nếu muốn công khai; xuất bản từ workflow bằng <code>GITHUB_TOKEN</code> tự liên kết gói với repo; với đẩy từ CLI hãy thêm <code>LABEL org.opencontainers.image.source=https://github.com/OWNER/REPO</code> vào Dockerfile (cùng <code>…description</code> tối đa 512 ký tự, <code>…licenses</code> theo SPDX); gói liên kết thừa hưởng quyền của repo. Xác thực CLI cần PAT <em>classic</em> với <code>write:packages</code>; tên image viết thường (bài 66).',
          '<strong>Attestation</strong> (<code>actions/attest@v4</code>): chứng nhận nguồn gốc build có chữ ký (workflow, repo, commit SHA, sự kiện kích hoạt…); một mình nó đạt "SLSA v1.0 Build Level 2"; repo công khai dùng Sigstore Public Good Instance với nhật ký minh bạch công khai. Docs cảnh báo: attestation <em>không</em> bảo đảm artifact an toàn, chỉ chứng minh nó được build từ đâu.',
        ]),
        code(J`
name: Release
on:
  push:
    tags: ['v*']

permissions:
  contents: read

jobs:
  publish-image:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write                     # đẩy lên GHCR
      id-token: write                     # attestation (OIDC)
      attestations: write
    steps:
      - uses: actions/checkout@<SHA>
      - uses: docker/login-action@<SHA>
        with:
          registry: ghcr.io
          username: §{{ github.actor }}
          password: §{{ secrets.GITHUB_TOKEN }}
      - id: build
        uses: docker/build-push-action@<SHA>
        with:
          context: .
          push: true
          tags: ghcr.io/§{{ github.repository }}:§{{ github.ref_name }}     # [GHCR yêu cầu tên viết thường: xử lý nếu OWNER có chữ hoa]
      - uses: actions/attest@<SHA>        # v4
        with:
          subject-name: ghcr.io/§{{ github.repository }}      # KHÔNG kèm tag
          subject-digest: §{{ steps.build.outputs.digest }}
          push-to-registry: true
`, { lang: 'yaml', title: '.github/workflows/release.yml (rút gọn: thêm bước quét Trivy trước khi đẩy như bài 66)' }),
        code(J`
# Người dùng kiểm chứng image đã được build từ đúng repo/workflow
gh attestation verify oci://ghcr.io/OWNER/IMAGE:TAG -R OWNER/REPO
`, { lang: 'bash' }),
        note('Quy trình thủ công cho bản phát hành đầu tiên: (1) gộp mọi thứ vào <code>main</code> với CI xanh; (2) cập nhật CHANGELOG/phiên bản; (3) <code>git tag v1.0.0 && git push origin v1.0.0</code>; (4) workflow Release chạy; (5) tạo Release trên GitHub từ tag với "Generate release notes", đính kèm jar nếu muốn; (6) cài thử image theo README trên máy sạch. Dùng <code>gh release create</code> với tuỳ chọn tạo ghi chú tự động là cách làm từ dòng lệnh theo hiểu biết chung (tôi không tra tài liệu của nó).'),

        h('7. Bảo vệ nhánh chính'),
        p('Mục tiêu: không ai (kể cả bạn lúc mệt) đẩy thẳng code chưa qua CI vào <code>main</code>. GitHub có <strong>rulesets</strong> (mới) và <strong>branch protection</strong> cổ điển, dùng chồng lên nhau được. Quy tắc theo tài liệu:'),
        table(['Quy tắc', 'Tác dụng', 'Ghi chú'], [
          ['<strong>Require a pull request before merging</strong>', 'Buộc đi qua PR; tuỳ chọn số người duyệt, bỏ duyệt cũ khi có commit mới, duyệt của chủ mã (code owner), người đẩy cuối không tự duyệt, phải giải quyết hết hội thoại', 'Một mình trong repo cá nhân: không tự duyệt được, nên có thể chỉ cần PR + kiểm tra bắt buộc'],
          ['<strong>Require status checks to pass</strong>', 'Phải qua <code>build-test</code>, <code>codeql-analyze</code>, <code>dependency-review</code>; chế độ nghiêm ("branch phải cập nhật") hoặc lỏng', 'Tên job duy nhất giữa các workflow'],
          ['<strong>Require linear history</strong>', 'Chỉ cho phép squash hoặc rebase merge', 'Lịch sử <code>main</code> gọn, mỗi PR một commit có nghĩa'],
          ['<strong>Block force pushes</strong> · <strong>Restrict deletions</strong>', 'Cấm ghi đè lịch sử và xoá nhánh', 'Mặc định được bật trong ruleset'],
          ['<strong>Require code scanning results</strong>', 'Chặn gộp theo mức nghiêm trọng của cảnh báo CodeQL', 'Cần thiết lập code scanning'],
          ['<strong>Require signed commits</strong>', 'Chỉ chấp nhận commit có chữ ký', 'Tuỳ chọn; cần bạn thiết lập ký commit'],
        ]),
        ul([
          'Đường đi: <em>Settings → Rulesets → New ruleset → New branch ruleset</em> (mẫu nhánh theo fnmatch; có thể nhập ruleset dựng sẵn từ <code>github/ruleset-recipes</code>); hoặc <em>Settings → Branches → Add classic branch protection rule</em>. Một repo có tối đa 75 ruleset; khi nhiều ruleset cùng áp dụng, <em>phiên bản nghiêm nhất của mỗi quy tắc thắng</em>. Ruleset còn có trạng thái <em>Evaluate</em> để thử trước khi bật (theo trang tạo ruleset).',
          '<strong>Bypass:</strong> ruleset cho phép danh sách bỏ qua (admin repo, vai trò, đội, GitHub App, Dependabot); với bảo vệ nhánh cổ điển, danh sách bỏ qua chỉ thêm được khi repo thuộc một tổ chức, và <em>mặc định admin vẫn bỏ qua được</em> trừ khi chọn "Do not allow bypassing the above settings". Với dự án portfolio, tự chặn cả mình là cách tập kỷ luật.',
          '<strong>Tính khả dụng theo gói:</strong> tôi <em>không</em> tìm thấy trong các trang đã đọc câu khẳng định rulesets/branch protection miễn phí cho repo công khai trên tài khoản cá nhân Free; một số tính năng (như ruleset toàn tổ chức) dành cho Team/Enterprise. <strong>Hãy mở Settings của chính repo</strong> để biết bạn có gì.',
          '<strong>Chuỗi đã bật:</strong> sau khi bật, thử đẩy thẳng lên <code>main</code> và mở PR có test đỏ: cả hai phải bị chặn. Một quy tắc chưa được thử là quy tắc chưa tồn tại.',
        ]),

        h('8. Bảo mật repo: tổng hợp'),
        table(['Lớp', 'Công cụ', 'Trạng thái cần đạt'], [
          ['Bí mật', 'Rà soát thủ công + secret scanning + push protection', 'Không bí mật trong repo; cảnh báo bí mật = 0 hoặc đã thu hồi'],
          ['Phụ thuộc', 'Dependabot alerts + security updates + version updates; dependency review ở PR', 'Không lỗ hổng mức cao chưa xử lý; PR phụ thuộc đi qua CI'],
          ['Mã nguồn', 'CodeQL (<code>security-extended</code>) hằng tuần và mỗi PR', 'Cảnh báo được phân loại và xử lý/ghi chú lý do bỏ qua'],
          ['Chuỗi cung ứng build', 'Action ghim SHA; quyền workflow tối thiểu; attestation cho image', 'Không action không ghim; <code>permissions</code> khai báo ở mọi workflow'],
          ['Quy trình', 'Ruleset bảo vệ <code>main</code>; SECURITY.md', 'Có kênh báo lỗ hổng riêng tư và thời gian phản hồi mong đợi'],
        ]),
        warn('<strong>Bảo mật của chính workflow:</strong> không nội suy <code>github.event.*</code> (tiêu đề PR, tên nhánh…) vào <code>run:</code>; không dùng <code>pull_request_target</code> với mã từ fork; secret không được đẩy ra log; <code>GITHUB_TOKEN</code> chỉ cấp quyền cần thiết (bài 66). Một repo công khai bị PR độc từ fork tấn công qua CI là sự cố có thật.'),

        h('9. Kiểm tra bằng "mắt người lạ"'),
        ol([
          '<strong>Máy sạch:</strong> clone repo vào một thư mục/máy/container không có cấu hình cá nhân của bạn; làm <em>đúng</em> theo README, không bỏ bước nào. Bấm giờ.',
          '<strong>Nhờ một người khác</strong> (bạn học, đồng nghiệp) làm điều tương tự mà không hỏi bạn. Ghi lại từng chỗ họ vấp: đó là lỗi của README.',
          '<strong>Đọc README như nhà tuyển dụng:</strong> trong 30 giây đầu có hiểu dự án là gì, khác gì, có chạy được không? Ảnh/GIF demo có giúp không?',
          '<strong>Đọc repo như người bảo trì:</strong> cấu trúc có dễ hiểu không, ADR có giải thích "vì sao", test có chạy một lệnh không, lịch sử commit có đọc được không?',
          '<strong>Đọc như kẻ tấn công:</strong> tài liệu OpenAPI phơi gì, workflow có lỗ hổng không, có bí mật nào lọt không, mật khẩu mẫu có dễ bị dùng nhầm ở production không?',
        ]),

        h('10. Trình bày danh mục dự án'),
        ul([
          '<strong>Mô tả repo và chủ đề (topics)</strong> trong phần About: một câu rõ ràng + vài topic (<code>spring-boot</code>, <code>java</code>, …); ghim các repo tốt nhất trên hồ sơ (cách thiết lập và tính năng "profile README" nằm ngoài các trang tôi đọc, trừ việc README của repo <code>&lt;username&gt;/&lt;username&gt;</code> hiện trên hồ sơ).',
          '<strong>Ít mà tốt:</strong> hai đến ba repo hoàn thiện đầy đủ (README, test, CI, ADR, đo lường) có giá trị hơn mười repo bỏ dở. Với repo bỏ dở, lưu trữ (archive) hoặc ghi rõ trạng thái.',
          '<strong>Kể câu chuyện kỹ thuật:</strong> mỗi dự án nên có một đoạn về <em>bài toán khó nhất bạn gặp</em> (tồn kho đồng thời, rò rỉ giữa tenant, saga kẹt…), cách bạn đo, giải quyết và bài học: đây là phần nhà tuyển dụng nhớ.',
          '<strong>Bản chạy trực tuyến (live demo):</strong> chỉ khi bạn đã đặt ngân sách giới hạn và cảnh báo chi phí, tắt các endpoint nguy hiểm, và <em>không</em> để dữ liệu thật (bài 69, 75). Một demo bị lạm dụng làm hoá đơn tăng vọt hoặc lộ dữ liệu có hại hơn là không có demo.',
        ]),

        h('11. Rubric tự đánh giá'),
        table(['Hạng mục', 'Trọng số', 'Đạt khi'], [
          ['<strong>README & người lạ chạy được</strong>', '25%', 'Chạy trong 5 phút trên máy sạch (đã thử bởi người khác); có kiến trúc (Mermaid), giới hạn đã biết, liên kết ADR'],
          ['<strong>OpenAPI</strong>', '15%', 'Sinh từ code, tệp commit và được CI kiểm tra lệch; lint đạt; scheme bảo mật + mô tả lỗi; không lộ endpoint nội bộ'],
          ['<strong>CI/CD</strong>', '20%', 'Build + test xanh trên runner sạch; quyền tối thiểu; action ghim SHA; phát hành theo tag lên GHCR với attestation (có <code>gh attestation verify</code> thành công)'],
          ['<strong>Bảo mật repo</strong>', '20%', 'Không bí mật trong lịch sử; CodeQL + dependency review + Dependabot hoạt động; secret scanning bật; ruleset chặn đẩy thẳng và PR đỏ (đã thử)'],
          ['<strong>Tài liệu cộng đồng & giấy phép</strong>', '10%', 'LICENSE hợp lệ (GitHub nhận diện), CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, mẫu issue/PR; hồ sơ cộng đồng đầy đủ'],
          ['<strong>Trình bày</strong>', '10%', 'Mô tả + topics, demo/ảnh, lịch sử commit sạch, bản phát hành đầu tiên với ghi chú có nghĩa'],
        ]),
        h3('Mở rộng'),
        ul([
          'Công bố tài liệu API tĩnh lên GitHub Pages bằng workflow riêng và kiểm tra bằng đường dẫn công khai.',
          'Thêm SBOM (hồ sơ attestation hỗ trợ SBOM; tài liệu nhắc <code>anchore-sbom-action</code> để sinh) và quét image bằng Trivy trước khi phát hành (bài 66).',
          'Thiết lập repo <code>.github</code> mặc định cho các tệp cộng đồng dùng chung.',
          'Kiểm thử hợp đồng với một consumer giả (Pact, bài 60) chạy trong CI.',
          'Tự động hoá ghi chú phát hành theo nhãn PR, kèm <code>.github/release.yml</code> phân nhóm "Breaking Changes", "Features", "Dependencies".',
        ]),
      ],
      summary: [
        'Repo công khai là sản phẩm: README trả lời "làm gì/chạy thế nào" trong 5 phút (Mermaid, badge, liên kết tương đối), giấy phép rõ ràng, SECURITY/CONTRIBUTING/CODE_OF_CONDUCT/mẫu issue-PR; rà soát bí mật và dữ liệu cá nhân TRƯỚC khi công khai.',
        'OpenAPI: springdoc 3.x cho Boot 4 (Jackson 3); commit <code>docs/openapi.yaml</code> và để test/CI báo lệch; lint bằng Spectral/vacuum; chỉ công bố phần API công khai; các chi tiết chưa xác nhận (plugin Maven, tên gói annotation, API versioning) cần đối chiếu.',
        'CI/CD tách workflow nhỏ, quyền tối thiểu, tên job duy nhất, action ghim SHA: <code>ci.yml</code>, CodeQL (<code>java-kotlin</code>, không hỗ trợ tính năng preview), dependency review, Dependabot, release theo tag → GHCR → <code>actions/attest</code>.',
        'Bảo vệ <code>main</code> bằng ruleset (PR, status checks, linear history, chặn force push) và thử thật; kiểm tra bằng "mắt người lạ"; trình bày ít mà tốt, kể câu chuyện kỹ thuật, trung thực về giới hạn.',
      ],
      exercises: [
        { title: 'Mốc 1: rà soát và dọn repo', desc: 'Duyệt <code>git log -p</code> tìm bí mật và dữ liệu cá nhân, chạy một công cụ quét bí mật, hoàn thiện <code>.gitignore</code>, thêm <code>.env.example</code>, thay dữ liệu mẫu bằng dữ liệu giả. Nếu tìm thấy bất kỳ khoá thật nào: thu hồi và cấp mới trước khi làm tiếp.', hint: 'Kiểm tra cả các nhánh, tag và ảnh chụp màn hình trong docs.' },
        { title: 'Mốc 2: README và tài liệu cộng đồng', desc: 'Viết README theo khung (5 phút chạy, Mermaid, badge, giới hạn đã biết), thêm LICENSE (nguyên văn giấy phép bạn chọn), CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, mẫu issue và PR. Kiểm tra trang Community standards.', hint: 'Giữ LICENSE nguyên văn để GitHub nhận diện được.' },
        { title: 'Mốc 3: OpenAPI được kiểm soát', desc: 'Thêm springdoc 3.x, khai báo scheme JWT, mô tả Problem Details; viết test sinh/so sánh <code>docs/openapi.yaml</code>; thêm bước lint Spectral vào CI. Cố ý đổi một DTO và quan sát CI báo lệch; ẩn endpoint nội bộ bằng <code>@Hidden</code> hoặc <code>pathsToMatch</code>.', hint: 'Đảm bảo thứ tự khoá ổn định để tránh báo lệch giả.' },
        { title: 'Mốc 4: CI/CD và quét bảo mật', desc: 'Workflow CI, CodeQL (<code>security-extended</code>), dependency review, <code>dependabot.yml</code> (maven, github-actions, docker). Ghim mọi action theo SHA, khai báo <code>permissions</code> tối thiểu, đặt tên job duy nhất. Ghi lại cảnh báo CodeQL đầu tiên và cách xử lý.', hint: 'Dùng Dependabot để cập nhật các SHA đã ghim.' },
        { title: 'Mốc 5: phát hành', desc: 'Thêm <code>.github/release.yml</code>, workflow Release (tag → build → GHCR → attestation), gắn tag <code>v1.0.0</code>, tạo Release với ghi chú tự sinh. Kiểm chứng bằng <code>gh attestation verify</code> và kéo image về chạy thử theo README.', hint: 'Nhớ LABEL <code>org.opencontainers.image.source</code> và đặt visibility gói nếu muốn công khai.' },
        { title: 'Mốc 6: bảo vệ nhánh và kiểm tra người lạ', desc: 'Tạo ruleset cho <code>main</code> (PR, status checks bắt buộc, linear history, chặn force push). Thử đẩy thẳng lên main và mở PR có test đỏ để xác nhận bị chặn. Cuối cùng nhờ một người khác clone và chạy theo README; ghi lại mọi chỗ họ vấp và sửa.', hint: 'Nếu ruleset không khả dụng cho tài khoản của bạn, ghi lại điều đó và dùng phương án branch protection hoặc kỷ luật quy trình.' },
      ],
      quiz: [],
    },

  });
})();
