(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 49 ───────────────────────── */
    49: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Dựng Keycloak bằng Docker làm nhà cung cấp danh tính (SSO): realm, client, vai trò, người dùng',
        'Lấy token từ Keycloak và dùng nó để gọi Library API (cấu hình issuer, audience, vai trò)',
        'Hiểu CORS: vì sao có, preflight là gì, cấu hình đúng với Spring Security và các lỗi thường gặp',
        'Hiểu CSRF: khi nào cần chống, khi nào có thể tắt; cấu hình cho API và SPA',
        'Nắm các header bảo mật và những lớp phòng thủ nên có thêm',
      ],
      blocks: [
        h('1. SSO và Keycloak'),
        p('<strong>SSO (Single Sign-On)</strong>: người dùng đăng nhập <em>một lần</em> ở một nơi tin cậy, dùng được nhiều ứng dụng. <strong>Keycloak</strong> là máy chủ danh tính mã nguồn mở: quản lý người dùng, đăng nhập (mật khẩu, MFA, passkey, đăng nhập mạng xã hội), cấp token OAuth2/OIDC, quản lý vai trò. Bạn <em>giao</em> toàn bộ phần khó (lưu mật khẩu, đặt lại mật khẩu, khoá tài khoản, MFA) cho nó; API của bạn chỉ kiểm tra token (bài 48).'),
        table(['Khái niệm Keycloak', 'Ý nghĩa'], [
          ['<strong>Realm</strong>', 'Một "vùng" độc lập chứa người dùng, vai trò, client của một hệ thống. Realm <code>master</code> chỉ để quản trị Keycloak; hãy tạo realm riêng (ví dụ <code>library</code>)'],
          ['<strong>Client</strong>', 'Một ứng dụng được phép đăng nhập qua realm: SPA, web, dịch vụ. <em>Public</em> (không giữ bí mật: SPA, mobile) hoặc <em>confidential</em> (có <code>client_secret</code>: backend)'],
          ['<strong>Realm role</strong> / client role', 'Vai trò: <code>LIBRARIAN</code>, <code>MEMBER</code>'],
          ['<strong>Group</strong>', 'Nhóm người dùng, gán vai trò chung'],
          ['<strong>Client scope / mapper</strong>', 'Quyết định claim nào xuất hiện trong token (ví dụ audience, vai trò, email)'],
        ]),

        h('2. Chạy Keycloak bằng Docker'),
        code(J`
docker run -p 127.0.0.1:8081:8080 \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:26.8.2 start-dev
`, { lang: 'bash', title: 'Keycloak ở chế độ phát triển, cổng 8081' }),
        ul([
          'Đây là lệnh của trang "Getting started" chính thức, chỉ đổi cổng máy sang <strong>8081</strong> để không đụng cổng 8080 của Library API. Tag phiên bản (<code>26.8.2</code>) ở thời điểm viết; hãy dùng bản ổn định mới nhất.',
          'Mở <code>http://localhost:8081/admin</code>, đăng nhập <code>admin</code>/<code>admin</code>.',
          '<code>127.0.0.1:</code> ở đầu cổng chỉ cho phép truy cập từ chính máy bạn.',
        ]),
        warn('<code>start-dev</code> với mật khẩu quản trị <code>admin</code> chỉ dành cho <strong>máy phát triển</strong>. Production cần: cơ sở dữ liệu PostgreSQL (không dùng DB nhúng), HTTPS, tên miền (hostname) đúng, mật khẩu quản trị mạnh và cấu hình riêng (<code>start</code>, không phải <code>start-dev</code>).'),
        h3('Dựng cấu hình bằng giao diện (lần đầu)'),
        ol([
          '<strong>Manage realms → Create realm</strong>, tên <code>library</code>.',
          '<strong>Realm roles → Create role</strong>: <code>LIBRARIAN</code> và <code>MEMBER</code>.',
          '<strong>Users → Create new user</strong>: <code>an</code> (vai trò <code>MEMBER</code>) và <code>binh</code> (vai trò <code>LIBRARIAN</code>); tab <em>Credentials</em> → đặt mật khẩu, tắt <em>Temporary</em>. Gán vai trò ở tab <em>Role mapping</em>.',
          '<strong>Clients → Create client</strong> (OpenID Connect): <code>library-web</code> cho SPA (public, bật <em>Standard flow</em>, redirect URI của SPA, ví dụ <code>http://localhost:5173/*</code>, và PKCE); <code>library-cli</code> chỉ để thử nghiệm bằng curl (public, bật <em>Direct access grants</em>).',
          '<strong>Audience:</strong> tạo một client scope có mapper <em>Audience</em> thêm <code>library-api</code> vào access token, rồi gán scope đó làm mặc định cho các client trên (xem cảnh báo bên dưới).',
        ]),
        warn('<strong>Audience là bẫy phổ biến nhất khi tích hợp Keycloak:</strong> mặc định claim <code>aud</code> của access token Keycloak là <code>account</code>, không phải API của bạn. Nếu API đặt <code>audiences: library-api</code> mà bạn quên mapper, mọi token đều bị từ chối với 401. Hãy giải mã token (bài 48) và kiểm tra <code>aud</code> thực tế. Giao diện Keycloak thay đổi giữa các bản; nếu tên menu khác, hãy tìm theo khái niệm (client scope → mappers → Audience).'),
        h3('Dựng cấu hình bằng file (lặp lại được)'),
        p('Cách thủ công không tái lập được. Xuất realm thành file JSON và để Keycloak <strong>nhập lúc khởi động</strong>, nhờ vậy cả đội và CI có cùng cấu hình:'),
        code(J`
services:
  keycloak:
    image: quay.io/keycloak/keycloak:26.8.2
    command: start-dev --import-realm
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    ports:
      - "127.0.0.1:8081:8080"
    volumes:
      - ./keycloak/import:/opt/keycloak/data/import          # đặt library-realm.json vào đây
`, { lang: 'yaml', title: 'compose.yaml (phần Keycloak)' }),
        code(J`
{
  "realm": "library",
  "enabled": true,
  "roles": { "realm": [ { "name": "LIBRARIAN" }, { "name": "MEMBER" } ] },
  "clientScopes": [
    {
      "name": "library-api-audience",
      "protocol": "openid-connect",
      "attributes": { "include.in.token.scope": "false" },
      "protocolMappers": [
        {
          "name": "audience-library-api",
          "protocol": "openid-connect",
          "protocolMapper": "oidc-audience-mapper",
          "config": { "included.client.audience": "library-api", "access.token.claim": "true", "id.token.claim": "false" }
        }
      ]
    }
  ],
  "clients": [
    {
      "clientId": "library-cli", "publicClient": true, "standardFlowEnabled": false,
      "directAccessGrantsEnabled": true, "defaultClientScopes": ["library-api-audience"]
    },
    {
      "clientId": "library-web", "publicClient": true, "standardFlowEnabled": true,
      "redirectUris": ["http://localhost:5173/*"], "webOrigins": ["http://localhost:5173"],
      "attributes": { "pkce.code.challenge.method": "S256" }, "defaultClientScopes": ["library-api-audience"]
    }
  ],
  "users": [
    { "username": "an",   "enabled": true, "email": "an@example.com",
      "credentials": [ { "type": "password", "value": "an-dev",   "temporary": false } ], "realmRoles": ["MEMBER"] },
    { "username": "binh", "enabled": true, "email": "binh@example.com",
      "credentials": [ { "type": "password", "value": "binh-dev", "temporary": false } ], "realmRoles": ["LIBRARIAN"] }
  ]
}
`, { lang: 'json', title: 'keycloak/import/library-realm.json (tối giản, tham khảo)' }),
        note('Định dạng file realm xuất ra của Keycloak khá dài và thay đổi theo phiên bản. Cách an toàn nhất: dựng bằng giao diện, rồi dùng <em>Realm settings → Action → Partial export</em> (hoặc <code>kc.sh export</code>) để lấy file chuẩn của đúng phiên bản bạn dùng. Các mật khẩu trong file ví dụ (<code>an-dev</code>…) chỉ dành cho môi trường học; <strong>không bao giờ</strong> đưa mật khẩu thật vào repo.'),

        h('3. Nối Library API với Keycloak'),
        code(J`
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: http://localhost:8081/realms/library
          audiences: library-api
`, { lang: 'yaml' }),
        code(J`
# Điểm cuối hữu ích của realm
http://localhost:8081/realms/library/.well-known/openid-configuration      # khám phá: mọi URL khác
http://localhost:8081/realms/library/protocol/openid-connect/certs         # JWKS: khoá công khai
`, { lang: 'text' }),
        p('Lấy token để thử bằng curl (client <code>library-cli</code> chỉ dành cho thử nghiệm):'),
        code(J`
TOKEN=$(curl -s -X POST http://localhost:8081/realms/library/protocol/openid-connect/token \
  -d grant_type=password -d client_id=library-cli -d username=an -d password=an-dev | jq -r .access_token)

curl -i -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/loans/mine
`, { lang: 'bash' }),
        warn('Luồng <code>grant_type=password</code> (Direct access grants) <strong>chỉ để học và thử nghiệm</strong> vì ứng dụng biết mật khẩu người dùng. Nó đã bị loại khỏi OAuth 2.1 và Spring Security 7 gỡ hỗ trợ. Ứng dụng thật (SPA, mobile) dùng <strong>Authorization Code + PKCE</strong> với client <code>library-web</code>: để tự thử, dùng Postman hoặc thư viện <code>oidc-client-ts</code>/<code>keycloak-js</code> trong SPA.'),
        warn('<strong>Issuer phải khớp tuyệt đối với claim <code>iss</code> trong token</strong>, mà <code>iss</code> được Keycloak lấy từ địa chỉ mà client dùng để xin token. Nếu API chạy trong Docker và gọi Keycloak qua <code>http://keycloak:8080</code> nhưng người dùng xin token qua <code>http://localhost:8081</code>, hai issuer khác nhau và token bị từ chối. Cách xử lý: cấu hình hostname của Keycloak (<code>KC_HOSTNAME</code>) để có <em>một</em> địa chỉ công khai duy nhất, và để API dùng đúng địa chỉ đó cho <code>issuer-uri</code> (hoặc đặt <code>jwk-set-uri</code> riêng cho đường nội bộ, giữ <code>issuer-uri</code> là địa chỉ công khai).'),

        h('4. CORS'),
        h3('Vì sao có CORS?'),
        p('Trình duyệt áp dụng <strong>same-origin policy</strong>: JavaScript từ <code>http://localhost:5173</code> (SPA) <em>không được đọc</em> phản hồi từ <code>http://localhost:8080</code> (API) vì khác <em>origin</em> (scheme + host + cổng). <strong>CORS (Cross-Origin Resource Sharing)</strong> là cơ chế để API nói với trình duyệt: "origin này được phép".'),
        code(J`
Trình duyệt (SPA tại http://localhost:5173) gọi API có header Authorization hoặc method PUT/DELETE:

1) PREFLIGHT (trình duyệt tự gửi, KHÔNG kèm cookie/token)
   OPTIONS /api/loans
   Origin: http://localhost:5173
   Access-Control-Request-Method: POST
   Access-Control-Request-Headers: authorization, content-type

   ◄── 200 / 204
       Access-Control-Allow-Origin: http://localhost:5173
       Access-Control-Allow-Methods: GET, POST, …
       Access-Control-Allow-Headers: authorization, content-type
       Access-Control-Max-Age: 3600

2) Yêu cầu thật  POST /api/loans   (nếu preflight cho phép; nếu không, trình duyệt CHẶN và báo lỗi CORS)
`, { lang: 'text' }),
        warn('<strong>CORS không phải cơ chế bảo mật phía server.</strong> Nó chỉ <em>trình duyệt</em> áp dụng để bảo vệ người dùng; curl, Postman, một máy chủ khác gọi API của bạn thoải mái bất kể cấu hình CORS. Bảo vệ API vẫn là việc của xác thực/phân quyền. Ngược lại, tắt CORS trong Spring Security không bỏ được rào của trình duyệt, nó chỉ khiến SPA khác origin không gọi được API.'),
        code(J`
@Bean
UrlBasedCorsConfigurationSource corsConfigurationSource(LibraryProperties props) {
    var config = new CorsConfiguration();
    config.setAllowedOrigins(props.cors().allowedOrigins());                   // danh sách origin RÕ RÀNG từ cấu hình
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(List.of("Authorization", "Content-Type", "API-Version", "X-Request-Id"));
    config.setExposedHeaders(List.of("Location", "X-Request-Id", "Deprecation", "Sunset"));   // header JS được phép đọc
    config.setMaxAge(Duration.ofHours(1));                                     // cache kết quả preflight

    var source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", config);
    return source;
}

// Trong SecurityFilterChain:
http.cors(Customizer.withDefaults());                  // tự dùng bean UrlBasedCorsConfigurationSource ở trên
`),
        ul([
          '<strong>CORS phải được xử lý trước Spring Security</strong>: preflight không mang cookie hay token, nên nếu đi qua phân quyền sẽ bị 401. Cấu hình bằng <code>http.cors(...)</code> như trên (Spring Security chỉ tự cấu hình CORS khi có bean <code>UrlBasedCorsConfigurationSource</code>), <em>không</em> chỉ dựa vào <code>@CrossOrigin</code> hay <code>WebMvcConfigurer</code>.',
          '<strong>Liệt kê origin cụ thể</strong> theo từng môi trường (dev: <code>http://localhost:5173</code>; prod: tên miền thật) lấy từ cấu hình. Không dùng <code>*</code> kèm thông tin xác thực (cookie); không phản chiếu nguyên xi header <code>Origin</code> của request.',
          '<strong>Header tuỳ chỉnh</strong> (<code>API-Version</code> ở bài 35, <code>X-Request-Id</code> ở bài 37) phải có trong <code>allowedHeaders</code> (để gửi) và/hoặc <code>exposedHeaders</code> (để JS đọc từ phản hồi).',
          'Triệu chứng "chạy được bằng curl nhưng SPA báo lỗi CORS" gần như luôn là: thiếu origin, thiếu header trong danh sách cho phép, hoặc preflight bị chặn bởi bảo mật.',
        ]),

        h('5. CSRF'),
        p('<strong>CSRF (Cross-Site Request Forgery)</strong>: trang độc hại khiến <em>trình duyệt của nạn nhân</em> gửi một request tới trang bạn đã đăng nhập; vì trình duyệt <strong>tự đính kèm cookie</strong>, server tưởng đó là hành động thật của người dùng.'),
        code(J`
Nạn nhân đã đăng nhập ngân hàng (cookie phiên được lưu)
   │ mở trang độc hại evil.example, có sẵn form ẩn:
   │   <form action="https://bank.example/transfer" method="POST"> <input name="to" value="ke-tan-cong">…
   ▼
Trình duyệt tự gửi POST tới bank.example KÈM COOKIE → server thực hiện chuyển tiền
Phòng thủ: server yêu cầu thêm một TOKEN CSRF mà trang độc hại không thể đọc/biết
`, { lang: 'text' }),
        table(['Kiểu xác thực', 'Cookie tự động gửi?', 'Cần chống CSRF?'], [
          ['Cookie phiên (form login, session)', 'Có', '<strong>Có</strong>: mặc định bật trong Spring Security'],
          ['HTTP Basic', 'Trình duyệt tự gửi lại thông tin đăng nhập sau lần đầu', 'Có (nếu phục vụ trình duyệt)'],
          ['Bearer JWT trong header <code>Authorization</code> do JS đặt', '<strong>Không</strong>: trình duyệt không tự thêm', 'Thường không cần: có thể tắt'],
          ['JWT lưu trong <strong>cookie</strong>', 'Có', '<strong>Có</strong>'],
        ]),
        ul([
          'Theo tài liệu Spring Security: <em>"dịch vụ chỉ dành cho client không phải trình duyệt thì có thể tắt CSRF"</em>; nhưng nếu xác thực dựa trên thứ <strong>trình duyệt tự gửi</strong> (cookie, basic) thì vẫn dễ bị tấn công kể cả khi API "không có trạng thái".',
          'Library API của bạn dùng <strong>Bearer token trong header</strong>, không dùng cookie → tắt CSRF cho chuỗi filter <code>/api/**</code> là hợp lý (như đã làm ở bài 47–48), kèm lý do ghi chú ngay cạnh dòng cấu hình.',
        ]),
        code(J`
// Ứng dụng có cookie phiên (web truyền thống): GIỮ CSRF, gửi token qua cookie cho SPA
http.csrf(csrf -> csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse()));   // JS đọc cookie XSRF-TOKEN, gửi lại header X-XSRF-TOKEN

// Spring Security 7: cấu hình sẵn cho Single Page Application
http.csrf(csrf -> csrf.spa());

// Miễn trừ một số đường dẫn cụ thể (ví dụ webhook có chữ ký riêng)
http.csrf(csrf -> csrf.ignoringRequestMatchers("/webhooks/**"));
`),
        tip('Ngoài token CSRF, <strong>cookie <code>SameSite=Lax/Strict</code></strong> là lớp phòng thủ bổ sung rất hiệu quả (trình duyệt không gửi cookie trong yêu cầu chéo trang). Dùng cả hai, đừng chỉ dựa vào một.'),
        warn('Mọi request <strong>thay đổi trạng thái</strong> (POST/PUT/PATCH/DELETE) phải dùng đúng method; <code>GET</code> phải chỉ đọc (bài 27), vì CSRF chỉ bảo vệ các method "không an toàn". Một <code>GET /delete?id=1</code> phá vỡ toàn bộ mô hình.'),

        h('6. Header bảo mật và các lớp phòng thủ khác'),
        code(J`
http.headers(headers -> headers
    .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'"))   // API JSON thuần: không tải gì cả
    .frameOptions(frame -> frame.deny())
    .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)));
`),
        table(['Mối đe doạ', 'Phòng thủ', 'Ở bài'], [
          ['SQL injection', 'Tham số hoá (<code>PreparedStatement</code>, JPA, <code>JdbcClient</code>)', '26, 39, 43'],
          ['XSS', 'Mã hoá đầu ra (template engine tự escape), CSP, không tin dữ liệu người dùng; API trả JSON với đúng <code>Content-Type</code>', 'Bài này'],
          ['BOLA/IDOR (truy cập trái tài nguyên)', 'Kiểm tra chủ sở hữu theo từng tài nguyên', '47, 50'],
          ['Mass assignment', 'Dùng DTO riêng, không bind thẳng vào entity', '33'],
          ['Brute force, lạm dụng API', 'Giới hạn tốc độ (Redis), khoá tài khoản tạm, MFA', '44, 50'],
          ['Lộ bí mật', 'Biến môi trường/kho bí mật, không commit, không log', '25, 32'],
          ['Thư viện có lỗ hổng', 'Cập nhật thường xuyên (Dependabot), quét phụ thuộc', '24'],
          ['SSRF (server bị lừa gọi địa chỉ nội bộ)', 'Kiểm tra/chặn URL đầu vào; Spring Boot 4.1 thêm bộ lọc địa chỉ cho HTTP client', '51'],
          ['Lộ thông tin qua lỗi', 'Problem Details chung chung, không stack trace', '34'],
          ['Giao tiếp không mã hoá', 'HTTPS ở mọi nơi; HSTS', '67'],
        ]),
        note('Trên môi trường thật, HTTPS thường được kết thúc ở <strong>reverse proxy / ingress</strong> (bài 67) chứ không phải trong ứng dụng; hãy cấu hình ứng dụng nhận biết <code>X-Forwarded-*</code> (<code>server.forward-headers-strategy</code>) để việc chuyển hướng và HSTS hoạt động đúng. Header HSTS chỉ có tác dụng qua HTTPS.'),
      ],
      summary: [
        'Keycloak: realm, client, vai trò, mapper; dựng bằng Docker và file import để lặp lại được; chú ý <strong>audience</strong> và <strong>issuer</strong> khớp.',
        'Token thử nghiệm bằng grant password chỉ để học; ứng dụng thật dùng Authorization Code + PKCE.',
        'CORS là cơ chế của trình duyệt, không phải bảo mật phía server: origin cụ thể, xử lý trước Spring Security, đúng header cho phép/hiển thị.',
        'CSRF cần với xác thực bằng cookie; API Bearer-header có thể tắt có chủ đích; thêm SameSite làm lớp phụ.',
        'Phòng thủ nhiều lớp: header bảo mật, DTO, giới hạn tốc độ, HTTPS, cập nhật phụ thuộc.',
      ],
      exercises: [
        { title: 'Keycloak chạy được', desc: 'Chạy Keycloak bằng Docker (cổng 8081), dựng realm <code>library</code> với hai vai trò, hai người dùng và client <code>library-cli</code>. Lấy token bằng curl và giải mã payload để tìm <code>iss</code>, <code>aud</code>, <code>realm_access.roles</code>, <code>preferred_username</code>.', hint: 'Dùng <code>jq</code> để lấy <code>access_token</code> và phần giữa của token.' },
        { title: 'Săn lỗi audience', desc: 'Đặt <code>audiences: library-api</code> khi <em>chưa</em> có mapper và quan sát 401. Thêm mapper Audience, lấy token mới và xác nhận API chấp nhận.', hint: 'Trước khi sửa: <code>aud</code> thường là <code>account</code>.' },
        { title: 'Đóng gói cấu hình', desc: 'Xuất realm bằng Partial export và để Keycloak tự nhập lúc khởi động qua <code>--import-realm</code>. Chứng minh: xoá container, chạy lại, người dùng và vai trò vẫn còn.', hint: 'Đặt file vào thư mục được mount tại <code>/opt/keycloak/data/import</code>.' },
        { title: 'CORS thực nghiệm', desc: 'Dựng một trang HTML tĩnh ở cổng 5173 (<code>python -m http.server 5173</code>) dùng <code>fetch</code> gọi API có header <code>Authorization</code>. Quan sát lỗi CORS khi chưa cấu hình, rồi cấu hình <code>UrlBasedCorsConfigurationSource</code> và xác nhận preflight (<code>OPTIONS</code>) trong tab Network.', hint: 'Nhớ thêm <code>Authorization</code> vào <code>allowedHeaders</code>.' },
      ],
      quiz: [
        { q: 'API đặt <code>audiences: library-api</code>, mọi token Keycloak đều bị 401. Nguyên nhân hay gặp nhất?', options: ['Sai mật khẩu', 'Claim <code>aud</code> mặc định của Keycloak là <code>account</code>, thiếu mapper Audience thêm <code>library-api</code>', 'Thiếu CORS', 'Keycloak chưa khởi động'], answer: 1, explain: 'Cần thêm mapper audience vào client scope; xác nhận bằng cách giải mã token.' },
        { q: 'CORS bảo vệ API khỏi curl hay máy chủ khác gọi tới không?', options: ['Có', 'Không: CORS chỉ do trình duyệt áp dụng; bảo vệ API là việc của xác thực/phân quyền', 'Chỉ khi dùng HTTPS', 'Chỉ với POST'], answer: 1, explain: 'Máy khách không phải trình duyệt bỏ qua CORS hoàn toàn.' },
        { q: 'Khi nào có thể tắt CSRF một cách hợp lý?', options: ['Luôn luôn', 'Khi API chỉ xác thực bằng Bearer token trong header (trình duyệt không tự gửi)', 'Khi dùng cookie phiên', 'Khi bật CORS'], answer: 1, explain: 'CSRF khai thác việc trình duyệt tự đính kèm cookie; token trong header do JS đặt thì không bị.' },
        { q: 'Vì sao preflight CORS không được đi qua kiểm tra xác thực?', options: ['Vì tốn thời gian', 'Vì preflight do trình duyệt tự gửi, không kèm cookie/token, nên sẽ bị 401', 'Vì preflight dùng GET', 'Vì CORS bị tắt'], answer: 1, explain: 'Nên CORS phải được xử lý trước Spring Security (<code>http.cors(...)</code>).' },
      ],
    },

    /* ───────────────────────── BÀI 50 ───────────────────────── */
    50: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Dùng method security (@PreAuthorize, @PostAuthorize…) và biểu thức/bean tuỳ chỉnh để phân quyền theo tài nguyên',
        'Lưu mật khẩu đúng cách, biết các thuật toán và chiến lược nâng cấp băm',
        'Cấu hình đăng nhập bằng one-time token (magic link) và passkey (WebAuthn)',
        'Hiểu xác thực đa yếu tố của Spring Security 7 (FactorGrantedAuthority) và chọn chiến lược đăng nhập phù hợp',
      ],
      blocks: [
        h('1. Method security'),
        p('Luật ở <code>authorizeHttpRequests</code> dựa trên <strong>đường dẫn</strong>. Nhưng nhiều quy tắc phụ thuộc vào <strong>dữ liệu</strong> ("chỉ chủ của khoản mượn này"). <em>Method security</em> đặt quy tắc ngay trên method của service, nhờ vậy cũng bảo vệ khi method được gọi từ nơi khác (job, sự kiện, controller khác).'),
        code(J`
@Configuration
@EnableMethodSecurity                       // KHÔNG bật mặc định: phải khai báo
class MethodSecurityConfig { }
`),
        warn('Spring Boot Starter Security <strong>không tự bật</strong> method security. Thiếu <code>@EnableMethodSecurity</code>, mọi <code>@PreAuthorize</code> bị <em>lặng lẽ bỏ qua</em> và method không hề được bảo vệ. Hãy có một test chứng minh bị từ chối (mục 7). Annotation cũ <code>@EnableGlobalMethodSecurity</code> đã bị thay thế.'),
        table(['Annotation', 'Khi nào chạy', 'Dùng cho'], [
          ['<code>@PreAuthorize</code>', '<strong>Trước</strong> khi chạy method', 'Cách chính: kiểm tra vai trò, tham số, chủ sở hữu'],
          ['<code>@PostAuthorize</code>', 'Sau khi chạy, có <code>returnObject</code>', 'Kiểm tra theo kết quả trả về (cẩn thận: method đã chạy xong)'],
          ['<code>@PreFilter</code> / <code>@PostFilter</code>', 'Lọc collection tham số / kết quả', 'Lọc phần tử, nhưng <em>tải hết rồi mới lọc</em>: kém hiệu quả với dữ liệu lớn'],
        ]),
        code(J`
@Service
class LoanService {

    @PreAuthorize("hasRole('LIBRARIAN')")
    public List<OverdueRow> overdueReport() { … }

    @PreAuthorize("hasRole('LIBRARIAN') or @loanAuthz.isOwner(#id, authentication)")
    @Transactional(readOnly = true)
    public LoanResponse get(UUID id) { … }                     // #id là tham số của method

    @PreAuthorize("hasAuthority('SCOPE_loans:write') and #request.memberId() == authentication.name")
    public LoanResponse borrow(BorrowRequest request) { … }
}

@Component("loanAuthz")                                         // tên bean dùng sau dấu @ trong biểu thức
class LoanAuthorization {
    private final LoanRepository loans;
    LoanAuthorization(LoanRepository loans) { this.loans = loans; }

    boolean isOwner(UUID loanId, Authentication auth) {
        if (!(auth.getPrincipal() instanceof Jwt jwt)) return false;
        return loans.existsByIdAndMemberSubject(loanId, jwt.getSubject());          // một truy vấn nhẹ, không tải entity
    }
}
`),
        ul([
          'Biểu thức SpEL: <code>hasRole</code>, <code>hasAnyRole</code>, <code>hasAuthority</code>, <code>hasAllAuthorities</code>, <code>permitAll</code>, <code>denyAll</code>, biến <code>authentication</code>, <code>principal</code>; tham số bằng <code>#tên</code> (cần biên dịch với <code>-parameters</code>: Maven parent của Boot đã bật).',
          'Khi quy tắc phức tạp, <strong>gọi một bean</strong> (<code>@loanAuthz.isOwner(...)</code>) thay vì nhét logic dài vào chuỗi SpEL: dễ đọc, dễ test và refactor.',
          '<strong>Nhiều annotation trên cùng method thì "và" với nhau.</strong> Không lặp cùng một annotation hai lần trên một method (dùng <code>and</code>/<code>or</code> trong biểu thức).',
          'Method <strong>không có annotation thì không được bảo vệ</strong>: giữ luật catch-all trong <code>HttpSecurity</code> (<code>anyRequest().denyAll()</code>/<code>authenticated()</code>).',
          '<strong>Method security hoạt động qua proxy</strong> (bài 22): gọi <code>this.method()</code> trong cùng bean bỏ qua kiểm tra, y hệt bẫy của <code>@Transactional</code> (bài 41). Đặt annotation trên method được gọi từ bên ngoài bean.',
          '<code>@PostAuthorize</code> trên method <strong>ghi dữ liệu</strong> là xấu: method đã chạy và ghi xong rồi mới bị từ chối. Dùng <code>@PreAuthorize</code> cho thao tác ghi.',
          'Ưu tiên cấp <strong>authority</strong> cụ thể (<code>loans:write</code>) thay vì biểu thức vai trò phức tạp; có thể dựng phân cấp bằng <code>RoleHierarchy</code> (<code>ROLE_ADMIN &gt; ROLE_LIBRARIAN</code>).',
        ]),
        tip('<strong>Meta-annotation</strong> giúp gọn và dùng lại: <code>@Target({METHOD, TYPE}) @Retention(RUNTIME) @PreAuthorize("hasRole(\'LIBRARIAN\')") public @interface LibrarianOnly {}</code>, rồi gắn <code>@LibrarianOnly</code> lên method.'),
        note('Kết hợp hai lớp: <code>authorizeHttpRequests</code> cho luật thô theo đường dẫn (<em>"phải đăng nhập"</em>, <em>"chỉ thủ thư"</em>) và method security cho luật theo dữ liệu (<em>"chỉ chủ khoản mượn"</em>). Đây là "phòng thủ nhiều lớp" (bài 47). Với bảng <code>members.subject</code> lưu claim <code>sub</code> (bài 48), việc so khớp chủ sở hữu không phụ thuộc vào tên đăng nhập có thể đổi.'),

        h('2. Lưu mật khẩu cho đúng'),
        p('Nếu ứng dụng <em>vẫn</em> quản lý mật khẩu (không uỷ quyền cho nhà cung cấp danh tính), đây là kiến thức bắt buộc:'),
        table(['Thuật toán', 'Ghi chú'], [
          ['<strong>bcrypt</strong>', 'Phổ biến, ổn định; <code>BCryptPasswordEncoder</code> (mặc định strength 10, chỉnh được); giới hạn độ dài đầu vào ~72 byte'],
          ['<strong>Argon2</strong>', 'Hiện đại, chống phần cứng chuyên dụng tốt; <code>Argon2PasswordEncoder</code> cần thư viện BouncyCastle'],
          ['<strong>scrypt</strong>, <strong>PBKDF2</strong>', 'scrypt tốn bộ nhớ; PBKDF2 được chấp nhận khi cần tuân thủ FIPS'],
          ['<strong>Password4j</strong> (mới ở Spring Security 7)', 'Các encoder dựa trên Password4j: <code>Argon2Password4jPasswordEncoder</code>, <code>BcryptPassword4jPasswordEncoder</code>, <code>ScryptPassword4jPasswordEncoder</code>, <code>Pbkdf2Password4jPasswordEncoder</code>, <code>BalloonHashingPassword4jPasswordEncoder</code>'],
          ['<strong>MD5, SHA-1, SHA-256 thuần</strong>', '<strong>Không dùng</strong>: quá nhanh, bị bẻ khoá hàng loạt bằng GPU'],
        ]),
        ul([
          '<strong>Băm ≠ mã hoá:</strong> mã hoá đảo ngược được (có khoá); băm một chiều. Mật khẩu chỉ cần <em>so khớp</em>, nên băm.',
          '<strong>Salt</strong> ngẫu nhiên riêng cho mỗi mật khẩu được các encoder trên tự thêm và lưu trong chuỗi băm.',
          '<strong>Work factor</strong> chỉnh để một lần kiểm tra mất khoảng <strong>1 giây</strong> trên máy chủ thật. Tăng dần theo phần cứng.',
          '<strong><code>DelegatingPasswordEncoder</code></strong> lưu <code>{id}băm</code>, nên đổi thuật toán/độ khó về sau mà không làm hỏng người dùng cũ. Spring Security cho phép <strong>nâng cấp băm khi người dùng đăng nhập thành công</strong> (qua <code>UserDetailsPasswordService</code>: tra Javadoc để cài đặt).',
          '<strong>Chính sách mật khẩu hiện đại:</strong> ưu tiên <em>độ dài</em> hơn quy tắc ký tự phức tạp, <em>kiểm tra mật khẩu đã bị lộ</em> trong các vụ rò rỉ (Spring Security có hỗ trợ kiểm tra mật khẩu bị xâm phạm: xem tài liệu), cho phép trình quản lý mật khẩu dán vào, không bắt đổi định kỳ vô cớ.',
          '<strong>Đặt lại mật khẩu:</strong> gửi <em>token một lần</em> có hạn ngắn qua email; không tiết lộ email có tồn tại hay không; vô hiệu hoá token sau khi dùng và các phiên cũ sau khi đổi.',
          '<strong>Chống dò mật khẩu:</strong> giới hạn tốc độ đăng nhập theo tài khoản và IP (Redis, bài 44), khoá tạm sau nhiều lần sai, thêm MFA (mục 5).',
        ]),

        h('3. One-time token (magic link)'),
        p('Đăng nhập <strong>không mật khẩu</strong>: người dùng nhập tên/email, server sinh một token dùng một lần có hạn ngắn và gửi qua kênh họ kiểm soát (email); bấm đường dẫn là đăng nhập. Spring Security hỗ trợ sẵn:'),
        code(J`
http
    .authorizeHttpRequests(auth -> auth
        .requestMatchers("/login/**", "/ott/**").permitAll()
        .anyRequest().authenticated())
    .formLogin(Customizer.withDefaults())
    .oneTimeTokenLogin(Customizer.withDefaults());
`),
        ul([
          'Mặc định: <code>POST /ott/generate</code> sinh token; trang nộp token ở <code>GET /login/ott</code> (sinh sẵn); đổi bằng <code>tokenGeneratingUrl(…)</code> và <code>defaultSubmitPageUrl(…)</code>.',
          '<strong>Bạn phải tự cung cấp cách gửi token</strong> bằng một <code>OneTimeTokenGenerationSuccessHandler</code>: Spring không biết gửi email hay SMS của bạn.',
          'Token mặc định <strong>hết hạn sau 5 phút</strong>; đổi bằng bean <code>GenerateOneTimeTokenRequestResolver</code>.',
          'Mặc định lưu token <strong>trong bộ nhớ</strong> (<code>InMemoryOneTimeTokenService</code>): mất khi khởi động lại và không chia sẻ giữa các instance. <strong>Production nên dùng <code>JdbcOneTimeTokenService</code></strong> (tạo bảng theo schema trong tài liệu, quản lý bằng Flyway, bài 42).',
          'Mặc định <code>OneTimeTokenAuthenticationProvider</code> <strong>không kiểm tra</strong> tài khoản bị khoá/vô hiệu/hết hạn: cấu hình <code>AccountStatusUserDetailsChecker</code> cho nó nếu cần.',
        ]),
        code(J`
@Component
class MagicLinkSuccessHandler implements OneTimeTokenGenerationSuccessHandler {

    private final MailSender mailSender;
    private final UserEmailLookup emails;
    private final OneTimeTokenGenerationSuccessHandler redirect = new RedirectOneTimeTokenGenerationSuccessHandler("/ott/sent");

    MagicLinkSuccessHandler(MailSender mailSender, UserEmailLookup emails) { this.mailSender = mailSender; this.emails = emails; }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, OneTimeToken token)
            throws IOException, ServletException {
        String link = UriComponentsBuilder.fromUriString(UrlUtils.buildFullRequestUrl(request))
                .replacePath(request.getContextPath()).replaceQuery(null).fragment(null)
                .path("/login/ott").queryParam("token", token.getTokenValue())
                .toUriString();

        var mail = new SimpleMailMessage();
        mail.setTo(emails.emailOf(token.getUsername()));
        mail.setSubject("Liên kết đăng nhập Thư viện");
        mail.setText("Bấm vào đây để đăng nhập (hết hạn sau 5 phút): " + link);
        mailSender.send(mail);

        redirect.handle(request, response, token);                  // chuyển tới trang "đã gửi email"
    }
}
`, { title: 'Gửi magic link bằng email' }),
        warn('Trang "đã gửi email" phải trả <strong>cùng một thông báo</strong> dù email có tồn tại hay không ("nếu tài khoản tồn tại, chúng tôi đã gửi liên kết"), để không lộ danh sách người dùng. Không ghi token vào log. Dùng HTTPS: ai lấy được liên kết là đăng nhập được.'),

        h('4. Passkeys (WebAuthn)'),
        p('<strong>Passkey</strong> thay mật khẩu bằng <em>mật mã khoá công khai</em>: thiết bị của người dùng giữ khoá riêng (mở bằng vân tay/khuôn mặt/PIN), server chỉ lưu khoá công khai. Ưu điểm lớn: <strong>chống phishing</strong> (khoá gắn với tên miền thật), không có mật khẩu để lộ hay đoán, trải nghiệm nhanh.'),
        code(J`
ĐĂNG KÝ (người dùng đã đăng nhập bằng cách khác)        ĐĂNG NHẬP
 server ──challenge──► trình duyệt/thiết bị                server ──challenge──► thiết bị
 thiết bị tạo cặp khoá cho tên miền này,                   thiết bị ký challenge bằng khoá riêng
 gửi KHOÁ CÔNG KHAI về                                     (sau khi xác minh người dùng tại chỗ)
 server lưu khoá công khai                                 server kiểm tra chữ ký bằng khoá công khai đã lưu
`, { lang: 'text' }),
        code(J`
<dependency>
  <groupId>org.springframework.security</groupId>
  <artifactId>spring-security-webauthn</artifactId>          <!-- phiên bản do Boot/BOM quản lý -->
</dependency>
`, { lang: 'xml' }),
        code(J`
http
    .authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
    .formLogin(Customizer.withDefaults())
    .webAuthn(webAuthn -> webAuthn
            .rpName("Thư viện")                                       // tên hiển thị khi đăng ký
            .rpId("library.example.com")                              // "Relying Party ID": tên miền của bạn (localhost khi phát triển)
            .allowedOrigins("https://library.example.com"));          // origin chính xác của trang web
`),
        ul([
          'Cấu hình này thêm <strong>trang đăng ký passkey</strong> (<code>/webauthn/register</code>) và nút đăng nhập bằng passkey vào trang đăng nhập mặc định. Các điểm cuối: <code>POST /webauthn/register/options</code>, <code>POST /webauthn/register</code>, <code>POST /webauthn/authenticate/options</code>, <code>POST /login/webauthn</code>; chúng là POST nên cần <strong>token CSRF</strong>.',
          '<strong><code>rpId</code> và <code>allowedOrigins</code> phải khớp tên miền thật</strong> mà người dùng truy cập; sai là trình duyệt từ chối. WebAuthn yêu cầu ngữ cảnh an toàn (HTTPS), trừ <code>localhost</code> khi phát triển.',
          'Mặc định lưu <strong>trong bộ nhớ</strong>. Production: bean <code>JdbcPublicKeyCredentialUserEntityRepository</code> và <code>JdbcUserCredentialRepository</code> (nhận <code>JdbcOperations</code>) để lưu vào database (tạo bảng theo schema trong tài liệu, quản lý bằng Flyway).',
          'Có thể thay thành phần lưu <code>PublicKeyCredentialCreationOptions</code> (mặc định trong <code>HttpSession</code>) hoặc bộ chuyển đổi thông điệp bằng cách khai báo trong DSL.',
        ]),
        warn('<strong>Thiết kế phục hồi tài khoản</strong> trước khi bật passkey: người dùng làm mất/đổi thiết bị thì sao? Cho phép đăng ký <em>nhiều</em> passkey, có kênh khôi phục an toàn (mã khôi phục, magic link kèm xác minh), và đừng để "quên mật khẩu" qua email trở thành cửa sau yếu hơn toàn hệ thống.'),

        h('5. Xác thực đa yếu tố (MFA) trong Spring Security 7'),
        p('Một yếu tố có thể bị lộ; <strong>hai yếu tố độc lập</strong> (thứ bạn biết + thứ bạn có) khó bị vượt qua hơn nhiều. Spring Security 7 thêm hỗ trợ MFA ở mức lõi: mỗi cơ chế xác thực thành công gắn một <code>FactorGrantedAuthority</code> vào <code>Authentication</code> (đăng nhập bằng mật khẩu → <code>FACTOR_PASSWORD</code>, one-time token → <code>FACTOR_OTT</code>, passkey → <code>FACTOR_WEBAUTHN</code>). Quy tắc truy cập chỉ cần <strong>yêu cầu các yếu tố đó</strong>.'),
        code(J`
// Yêu cầu CẢ mật khẩu LẪN one-time token cho mọi request cần xác thực
@EnableMultiFactorAuthentication(authorities = {
        FactorGrantedAuthority.PASSWORD_AUTHORITY,
        FactorGrantedAuthority.OTT_AUTHORITY })
@Configuration
class SecurityConfig { … }
// Người đăng nhập bằng mật khẩu được chuyển sang trang one-time token và ngược lại.
`),
        code(J`
// MFA có chọn lọc: chỉ khu vực nhạy cảm cần nhiều yếu tố
@EnableMultiFactorAuthentication(authorities = {})                  // tắt MFA toàn cục

@Bean
SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
    var mfa = AuthorizationManagerFactories.multiFactor()
            .requireFactors(FactorGrantedAuthority.PASSWORD_AUTHORITY, FactorGrantedAuthority.OTT_AUTHORITY)
            .build();

    http.authorizeHttpRequests(authorize -> authorize
                .requestMatchers("/admin/**").access(mfa.hasRole("ADMIN"))          // vai trò + đủ yếu tố
                .requestMatchers("/user/settings/**").access(mfa.authenticated())
                .anyRequest().authenticated())
        .formLogin(Customizer.withDefaults())
        .oneTimeTokenLogin(Customizer.withDefaults());
    return http.build();
}
`),
        ul([
          '<strong>Thời hạn của yếu tố:</strong> có thể yêu cầu xác thực lại nếu yếu tố cũ hơn một khoảng, ví dụ <code>.requireFactor(factor -> factor.passwordAuthority().validDuration(Duration.ofMinutes(30)))</code>.',
          'Cách đơn giản hơn: <code>.anyRequest().hasAllAuthorities(FactorGrantedAuthority.PASSWORD_AUTHORITY, FactorGrantedAuthority.OTT_AUTHORITY)</code>.',
          'Tài liệu còn mô tả MFA <em>theo điều kiện</em> (ví dụ chỉ yêu cầu nhiều yếu tố với người dùng đã đăng ký passkey) và <em>theo từng người dùng</em>; chi tiết và phiên bản bắt đầu hỗ trợ từng tính năng hãy xem trang MFA của tài liệu Spring Security.',
        ]),
        note('Nếu bạn dùng Keycloak (bài 49), MFA thường bật <strong>ở Keycloak</strong> (yêu cầu OTP/passkey ở bước đăng nhập), và API chỉ nhận token đã mang kết quả đó. Cơ chế MFA của Spring Security phù hợp khi chính ứng dụng Spring là nơi người dùng đăng nhập.'),

        h('6. Chọn chiến lược đăng nhập'),
        table(['Chiến lược', 'Ưu', 'Nhược', 'Dùng khi'], [
          ['<strong>Uỷ quyền cho IdP</strong> (OIDC: Keycloak, Entra ID, Auth0…)', 'Không tự gánh mật khẩu/MFA/phục hồi; SSO; chuẩn', 'Phụ thuộc dịch vụ ngoài/vận hành Keycloak', '<strong>Mặc định cho hầu hết hệ thống</strong>'],
          ['Mật khẩu + bcrypt/Argon2 (tự quản)', 'Toàn quyền kiểm soát', 'Phải tự làm đặt lại mật khẩu, khoá tài khoản, phát hiện lộ…', 'Ứng dụng nhỏ, nội bộ, bắt buộc tự quản'],
          ['One-time token (magic link)', 'Không mật khẩu để quên/lộ; đơn giản cho người dùng', 'Phụ thuộc bảo mật hộp thư', 'Ứng dụng người dùng cuối, bước xác minh thứ hai'],
          ['<strong>Passkeys</strong>', 'Chống phishing, trải nghiệm tốt, không mật khẩu', 'Phải thiết kế phục hồi; yêu cầu HTTPS và cấu hình tên miền', 'Ứng dụng hướng người dùng, kết hợp làm yếu tố chính hoặc thứ hai'],
          ['MFA (mật khẩu + yếu tố thứ hai)', 'Tăng mạnh độ an toàn', 'Thêm bước cho người dùng', 'Tài khoản đặc quyền (quản trị), thao tác nhạy cảm'],
        ]),
        tip('Với hệ thống mới: <strong>uỷ quyền cho nhà cung cấp danh tính</strong>, bật MFA/passkey ở đó, và chỉ tự quản mật khẩu khi không còn lựa chọn. Càng ít bí mật của người dùng nằm trong database của bạn, càng ít thứ có thể bị lộ.'),

        h('7. Kiểm thử bảo mật'),
        code(J`
@SpringBootTest
@AutoConfigureMockMvc
class LoanSecurityIT {

    @Autowired MockMvc mvc;

    @Test
    @WithMockUser(roles = "MEMBER")
    void memberCannotCallLibrarianOnlyMethod() {
        assertThatThrownBy(() -> loanService.overdueReport())
            .isInstanceOf(AccessDeniedException.class);             // chứng minh @EnableMethodSecurity đang hoạt động
    }

    @Test
    void memberCannotReadSomeoneElsesLoan() throws Exception {
        UUID bobsLoan = …;
        mvc.perform(get("/api/loans/{id}", bobsLoan)
                .with(jwt().jwt(j -> j.subject("an-subject")).authorities(new SimpleGrantedAuthority("ROLE_MEMBER"))))
           .andExpect(status().isForbidden());                      // hoặc 404 nếu bạn chọn không lộ sự tồn tại
    }

    @Test
    void librarianCanReadAnyLoan() throws Exception {
        mvc.perform(get("/api/loans/{id}", bobsLoan)
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_LIBRARIAN"))))
           .andExpect(status().isOk());
    }
}
`),
        ul([
          '<strong>Test âm</strong> quan trọng hơn test dương: "người không có quyền KHÔNG được vào".',
          'Test mọi đường dẫn mới <em>bị từ chối mặc định</em> khi không có luật (kiểm chứng <code>denyAll</code>).',
          'Cần <code>spring-boot-starter-security-test</code> ở Boot 4 (bài 47); bài 59 trình bày đầy đủ công cụ kiểm thử.',
        ]),
      ],
      summary: [
        'Method security: phải <code>@EnableMethodSecurity</code>; <code>@PreAuthorize</code> + bean tuỳ chỉnh cho quy tắc theo dữ liệu; hoạt động qua proxy.',
        'Mật khẩu: băm chậm có salt (bcrypt/Argon2…), work factor ~1 giây, <code>DelegatingPasswordEncoder</code>, chính sách hiện đại, đặt lại an toàn.',
        'One-time token: tự cung cấp cách gửi, hết hạn 5 phút, production dùng <code>JdbcOneTimeTokenService</code>.',
        'Passkey: <code>spring-security-webauthn</code>, <code>rpId</code> + <code>allowedOrigins</code> khớp tên miền, lưu bằng JDBC, thiết kế phục hồi.',
        'MFA trong Spring Security 7 dựa trên <code>FactorGrantedAuthority</code>; ưu tiên uỷ quyền cho IdP và bật MFA/passkey ở đó.',
      ],
      exercises: [
        { title: 'Method security có chủ sở hữu', desc: 'Bật <code>@EnableMethodSecurity</code>, bảo vệ <code>LoanService.get</code> bằng <code>@PreAuthorize("hasRole(\'LIBRARIAN\') or @loanAuthz.isOwner(#id, authentication)")</code> với bean <code>loanAuthz</code>. Viết test chứng minh hội viên B không đọc được khoản mượn của A.', hint: 'Nhớ lưu <code>sub</code> vào <code>members.subject</code> (migration mới) để so khớp.' },
        { title: 'Quên @EnableMethodSecurity', desc: 'Gỡ <code>@EnableMethodSecurity</code> khỏi cấu hình và chạy lại test ở trên. Quan sát việc bảo vệ biến mất mà không có cảnh báo nào, và giải thích vì sao đó là lý do phải có test âm.', hint: 'Đặt test này vào CI để bạn không bao giờ vô tình mất lớp bảo vệ.' },
        { title: 'Magic link', desc: 'Dựng một ứng dụng Spring Boot nhỏ riêng (form login + <code>oneTimeTokenLogin</code>). Cài <code>OneTimeTokenGenerationSuccessHandler</code> ghi liên kết ra log thay vì gửi email, thử đăng nhập, và thử dùng lại liên kết lần hai để thấy nó bị từ chối.', hint: 'Dùng <code>InMemoryOneTimeTokenService</code> mặc định; ghi chú vì sao production phải thay.' },
        { title: 'Passkey trên localhost', desc: 'Trong ứng dụng demo, thêm <code>.webAuthn(...)</code> với <code>rpId("localhost")</code> và origin <code>http://localhost:8080</code>, đăng ký một passkey và đăng nhập bằng nó. Ghi lại những gì bạn phải đổi khi triển khai lên tên miền thật.', hint: 'Cần trình duyệt hỗ trợ WebAuthn; liệt kê các việc: HTTPS, <code>rpId</code>, <code>allowedOrigins</code>, lưu JDBC.' },
      ],
      quiz: [
        { q: 'Bạn dùng <code>@PreAuthorize</code> nhưng quên <code>@EnableMethodSecurity</code>. Điều gì xảy ra?', options: ['Ứng dụng không khởi động', 'Annotation bị bỏ qua, method không được bảo vệ', 'Mọi request bị 403', 'Spring tự bật'], answer: 1, explain: 'Method security không bật mặc định; đây là lý do cần test chứng minh việc từ chối.' },
        { q: 'Vì sao nên gọi một bean (<code>@loanAuthz.isOwner(...)</code>) trong <code>@PreAuthorize</code> khi quy tắc phức tạp?', options: ['Chạy nhanh hơn', 'Dễ đọc, dễ test hơn so với chuỗi SpEL dài', 'Bắt buộc theo Spring', 'Để tắt CSRF'], answer: 1, explain: 'Logic phân quyền là code quan trọng: nên nằm trong class có thể kiểm thử.' },
        { q: 'Ưu điểm lớn nhất của passkey so với mật khẩu?', options: ['Dễ cài hơn', 'Chống phishing (khoá gắn với tên miền thật) và không có mật khẩu để lộ', 'Không cần HTTPS', 'Không cần người dùng'], answer: 1, explain: 'Khoá riêng nằm ở thiết bị người dùng; server chỉ giữ khoá công khai.' },
        { q: 'Vì sao <code>InMemoryOneTimeTokenService</code> không phù hợp cho production nhiều instance?', options: ['Chậm', 'Token mất khi khởi động lại và không chia sẻ giữa các instance; dùng <code>JdbcOneTimeTokenService</code>', 'Không an toàn về mật mã', 'Không hỗ trợ email'], answer: 1, explain: 'Lưu trong bộ nhớ của từng JVM, nên instance này không nhận ra token do instance kia sinh.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 6 ─────────────────────── */
    p6: {
      time: '12–16 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Bảo vệ Library API bằng Keycloak (OIDC) với Spring Security 7: Resource Server JWT, vai trò, phân quyền theo tài nguyên',
        'Áp dụng mặc định từ chối, method security, CORS, CSRF, header bảo mật, lỗi 401/403 chuẩn Problem Details',
        'Chứng minh bằng test rằng các quy tắc bảo mật hoạt động; lập danh sách kiểm tra theo OWASP API Top 10',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Bảo vệ <strong>Library API</strong> (Giai đoạn 5) như một hệ thống thật: người dùng đăng nhập qua <strong>Keycloak</strong>; <strong>thủ thư</strong> quản lý tài liệu, hội viên và xem báo cáo; <strong>hội viên</strong> chỉ xem và mượn dưới tên mình, chỉ thấy khoản mượn của mình. Khách (chưa đăng nhập) chỉ xem danh mục tài liệu.'),

        h('2. Yêu cầu'),
        h3('A. Nhà cung cấp danh tính'),
        ul([
          'Keycloak chạy bằng Docker Compose (cổng 8081) cùng PostgreSQL/Redis của dự án; realm <code>library</code> được <strong>nhập từ file JSON</strong> trong repo (vai trò <code>LIBRARIAN</code>, <code>MEMBER</code>, hai người dùng mẫu, client <code>library-web</code> với PKCE và client <code>library-cli</code> chỉ để thử nghiệm).',
          'Mapper <strong>audience</strong> thêm <code>library-api</code> vào access token; ghi trong README cách xác nhận bằng cách giải mã token.',
          'Mật khẩu người dùng mẫu chỉ là mật khẩu học tập, ghi rõ trong README; không có bí mật thật trong repo.',
        ]),
        h3('B. Resource Server'),
        ul([
          '<code>spring-boot-starter-security</code> + <code>spring-boot-starter-security-oauth2-resource-server</code> (+ <code>…-security-test</code>). <code>issuer-uri</code> và <code>audiences</code> cấu hình theo profile/biến môi trường.',
          '<code>JwtAuthenticationConverter</code> chuyển <code>realm_access.roles</code> → <code>ROLE_*</code>, giữ <code>SCOPE_*</code>.',
          'Bảng <code>members</code> thêm cột <code>subject</code> (migration Flyway mới, <code>UNIQUE</code>); lần đầu một người dùng gọi API, tạo hồ sơ hội viên từ claim (<em>just-in-time provisioning</em>), khoá định danh là <code>sub</code>.',
          '<strong>401 và 403 đều là <code>application/problem+json</code></strong> (entry point và access denied handler), giữ header <code>WWW-Authenticate: Bearer</code> ở 401; không lộ thông tin nhạy cảm.',
        ]),
        h3('C. Phân quyền'),
        code(J`
GET    /api/items, /api/items/{id}           công khai (khách xem được)
POST   /api/items, PUT/DELETE /api/items/…   LIBRARIAN
POST   /api/members                          LIBRARIAN
GET    /api/members/me                       đã đăng nhập
POST   /api/loans                            MEMBER (mượn cho chính mình)  |  LIBRARIAN (mượn hộ)
GET    /api/loans/mine                       đã đăng nhập: khoản mượn của chính mình
GET    /api/loans/{id}                       LIBRARIAN  hoặc  chủ khoản mượn
POST   /api/loans/{id}/return                LIBRARIAN  hoặc  chủ khoản mượn
GET    /api/reports/**                       LIBRARIAN
GET    /actuator/health/**                   công khai; các endpoint Actuator khác: LIBRARIAN (hoặc cổng quản trị riêng)
mọi đường dẫn còn lại                        từ chối (denyAll)
`, { lang: 'text' }),
        ul([
          '<code>anyRequest().denyAll()</code> ở cuối; luật cụ thể trước, tổng quát sau.',
          '<code>@EnableMethodSecurity</code> + <code>@PreAuthorize</code> với bean <code>loanAuthz</code> kiểm tra chủ sở hữu bằng <code>sub</code>; dùng truy vấn nhẹ (<code>existsBy…</code>), không tải entity chỉ để kiểm tra quyền.',
          'Hội viên không thể mượn <em>hộ</em> người khác (<code>memberId</code> trong body bị bỏ qua hoặc kiểm tra khớp với <code>sub</code>); không có mass assignment trên DTO.',
          'Chính sách khi truy cập tài nguyên của người khác: chọn <strong>404</strong> hay <strong>403</strong> và áp dụng nhất quán; ghi quyết định trong README.',
        ]),
        h3('D. Trình duyệt và lớp phòng thủ'),
        ul([
          '<strong>CORS</strong>: <code>UrlBasedCorsConfigurationSource</code> với danh sách origin lấy từ <code>LibraryProperties</code> theo profile (dev: <code>http://localhost:5173</code>); header <code>Authorization</code>, <code>API-Version</code>, <code>X-Request-Id</code> được phép; <code>Location</code>, <code>Deprecation</code>, <code>Sunset</code> được hiển thị. Không dùng <code>*</code>.',
          '<strong>CSRF</strong>: tắt cho chuỗi filter Bearer-only <code>/api/**</code> kèm chú thích lý do; một trang HTML tĩnh nhỏ gọi API bằng <code>fetch</code> chứng minh CORS hoạt động.',
          '<strong>Header bảo mật</strong>: CSP phù hợp API JSON, <code>X-Frame-Options</code>, <code>Referrer-Policy</code>; HSTS khi chạy sau HTTPS.',
          '<strong>Giới hạn tốc độ</strong> theo <code>sub</code> (hoặc IP với khách) bằng Redis (bài 44): quá ngưỡng trả <code>429</code> + <code>Retry-After</code>.',
          '<strong>Log</strong>: không bao giờ ghi token/mật khẩu; ghi sự kiện bảo mật (đăng nhập bị từ chối, 403) với <code>requestId</code> và <code>sub</code> (bài 37).',
        ]),
        h3('E. Kiểm thử (bắt buộc)'),
        ul([
          'Test <code>jwt()</code> + MockMvc: khách đọc được danh mục nhưng không ghi được (401); hội viên không xem được báo cáo (403); thủ thư xem được.',
          '<strong>Test BOLA</strong>: hội viên A không đọc/trả được khoản mượn của B (đúng chính sách 403/404); thủ thư thì được.',
          'Test method security: gọi trực tiếp service với <code>@WithMockUser</code> và chứng minh <code>AccessDeniedException</code> (phát hiện việc thiếu <code>@EnableMethodSecurity</code>).',
          'Test mọi đường dẫn không khai báo bị <code>denyAll</code> (thêm một endpoint thử rồi quên luật → bị chặn).',
          'Test cấu hình CORS: preflight <code>OPTIONS</code> từ origin cho phép trả header đúng; origin lạ không được cấp phép.',
          'Một test tích hợp end-to-end (Testcontainers Keycloak hoặc compose): xin token thật của <code>an</code> → gọi <code>GET /api/loans/mine</code> → 200; token cho audience sai → 401.',
        ]),

        h('3. Danh sách kiểm tra theo OWASP API Security Top 10'),
        p('Với mỗi mục, viết trong <code>SECURITY.md</code> điều bạn đã làm (hoặc lý do chưa áp dụng) và bằng chứng (test, cấu hình):'),
        table(['Mục', 'Gợi ý áp dụng cho Library API'], [
          ['Broken Object Level Authorization', 'Kiểm tra chủ sở hữu theo từng khoản mượn/hồ sơ; test BOLA'],
          ['Broken Authentication', 'Uỷ quyền cho Keycloak; kiểm tra <code>iss</code>/<code>aud</code>/<code>exp</code>; access token ngắn hạn'],
          ['Broken Object Property Level Authorization', 'DTO riêng cho từng vai trò; không lộ trường nội bộ (<code>internalNotes</code>); không mass assignment'],
          ['Unrestricted Resource Consumption', 'Giới hạn kích thước trang (<code>size ≤ 100</code>), giới hạn tốc độ, timeout (bài 41)'],
          ['Broken Function Level Authorization', 'Luật theo vai trò ở HTTP và method; <code>denyAll</code> mặc định'],
          ['Unrestricted Access to Sensitive Business Flows', 'Giới hạn mượn tối đa; giới hạn tốc độ thao tác mượn'],
          ['Server Side Request Forgery', 'Hiện chưa gọi URL do người dùng nhập; ghi chú khi thêm tích hợp (bài 51)'],
          ['Security Misconfiguration', 'CORS/CSRF/headers; Actuator hạn chế; không mật khẩu mặc định; profile prod'],
          ['Improper Inventory Management', 'API versioning và deprecation (bài 35); tắt endpoint không dùng; tài liệu OpenAPI'],
          ['Unsafe Consumption of APIs', 'Chưa có; ghi chú khi gọi dịch vụ ngoài'],
        ]),

        h('4. Cấu trúc đề xuất'),
        code(J`
library/
├── compose.yaml                           postgres + redis + keycloak
├── keycloak/import/library-realm.json
├── SECURITY.md                            quyết định + checklist OWASP + bằng chứng
├── src/main/resources/db/migration/V4__members_subject.sql
├── src/main/java/com/example/library/security/
│   ├── SecurityConfig.java                SecurityFilterChain, CORS, headers
│   ├── MethodSecurityConfig.java          @EnableMethodSecurity
│   ├── JwtRoleConverter.java
│   ├── LoanAuthorization.java             bean @loanAuthz
│   ├── ProblemDetailAuthenticationEntryPoint.java
│   ├── ProblemDetailAccessDeniedHandler.java
│   ├── MemberProvisioningFilter.java      tạo hồ sơ hội viên từ claim
│   └── RateLimitFilter.java
└── src/test/java/…/security/              SecurityRulesTest, LoanOwnershipTest, CorsTest, KeycloakIT
`, { lang: 'text' }),

        h('5. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Keycloak trong compose + realm import; lấy token bằng curl; giải mã và xác nhận <code>aud</code>', '3 giờ'],
          ['2', 'Resource Server + converter vai trò + luật HTTP + Problem Details 401/403', '3 giờ'],
          ['3', 'Method security + kiểm tra chủ sở hữu + provisioning hội viên theo <code>sub</code> + migration', '3 giờ'],
          ['4', 'CORS, header, CSRF có chủ đích, rate limit bằng Redis', '3 giờ'],
          ['5', 'Bộ test bảo mật (dương, âm, BOLA, CORS, tích hợp Keycloak); <code>SECURITY.md</code>', '3 giờ'],
        ]),

        h('6. Tiêu chí tự đánh giá'),
        ul([
          'Clone repo, <code>docker compose up -d</code>, lấy token cho <code>an</code> và <code>binh</code> bằng curl: <code>an</code> không xem được báo cáo (403), <code>binh</code> xem được; không token (401).',
          'Token cấp cho audience khác bị từ chối; token hết hạn bị từ chối.',
          'Thêm một controller mới mà quên khai báo luật: request bị từ chối (denyAll), có test chứng minh.',
          'Gỡ <code>@EnableMethodSecurity</code>: ít nhất một test đỏ.',
          'An không đọc/trả được khoản mượn của Bình; Bình (thủ thư) thì được.',
          'Mọi lỗi bảo mật là Problem Details; không stack trace, không phân biệt "sai user" và "sai mật khẩu" ở phía bạn.',
          'Không có token/bí mật trong log và trong Git (<code>git log -p</code> kiểm tra).',
          '<code>SECURITY.md</code> đủ 10 mục OWASP với bằng chứng.',
        ]),
        h3('Mở rộng'),
        ul([
          'Dựng SPA nhỏ (HTML + <code>oidc-client-ts</code>) đăng nhập bằng Authorization Code + PKCE với <code>library-web</code> và gọi API.',
          'Bật MFA/passkey ở Keycloak cho vai trò <code>LIBRARIAN</code> và quan sát token (claim <code>acr</code>/<code>amr</code>).',
          'Thử <code>@EnableMultiFactorAuthentication</code> trong một ứng dụng form-login riêng với password + one-time token.',
          'Đọc cấu hình bằng <code>.well-known/openid-configuration</code> và thêm test hợp đồng cho định dạng token.',
          'Quét phụ thuộc có lỗ hổng bằng công cụ trong CI (bài 66) và bật Dependabot (bài 24).',
          'Viết một mô hình mối đe doạ ngắn (STRIDE) cho luồng "hội viên mượn sách".',
        ]),
      ],
      summary: [
        'Library API giờ có danh tính thật: Keycloak cấp token, API kiểm tra, phân quyền theo vai trò <em>và</em> theo tài nguyên.',
        'Bảo mật được chứng minh bằng test (kể cả test âm và BOLA), không bằng niềm tin.',
        'Giai đoạn 7 sẽ thêm giao tiếp giữa các dịch vụ, resilience, messaging và virtual threads lên chính API này.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
