(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 47 ───────────────────────── */
    47: {
      time: '140 phút', level: 'Nâng cao',
      goals: [
        'Phân biệt xác thực (authentication) và phân quyền (authorization); hiểu 401 khác 403',
        'Nắm kiến trúc Spring Security: chuỗi filter, SecurityContext, Authentication, UserDetailsService, PasswordEncoder',
        'Viết SecurityFilterChain theo phong cách Spring Security 7 (chỉ lambda, requestMatchers, mặc định từ chối)',
        'Trả lỗi 401/403 thành Problem Details; lấy người dùng hiện tại; chống truy cập trái quyền theo tài nguyên',
        'Biết các thay đổi lớn của Spring Security 7 so với 6.x',
      ],
      blocks: [
        h('1. Hai câu hỏi khác nhau'),
        table(['', 'Xác thực (Authentication)', 'Phân quyền (Authorization)'], [
          ['Câu hỏi', '"Bạn là ai?"', '"Bạn được làm gì?"'],
          ['Ví dụ', 'Đăng nhập bằng mật khẩu, token, vân tay, passkey', 'Chỉ thủ thư mới xem được báo cáo; hội viên chỉ xem khoản mượn của chính mình'],
          ['HTTP khi thất bại', '<strong>401 Unauthorized</strong> (chưa chứng minh được danh tính)', '<strong>403 Forbidden</strong> (biết là ai nhưng không được phép)'],
          ['Thứ tự', 'Luôn trước', 'Sau khi đã biết danh tính'],
        ]),
        p('Bảo mật không phải một tính năng thêm vào cuối dự án mà là một tập <strong>thói quen thiết kế</strong>. Ba nguyên tắc dùng xuyên suốt giai đoạn này:'),
        ul([
          '<strong>Mặc định từ chối (deny by default):</strong> thứ gì không được cho phép rõ ràng thì bị chặn.',
          '<strong>Đặc quyền tối thiểu (least privilege):</strong> mỗi người dùng/dịch vụ chỉ có quyền đủ để làm việc của mình.',
          '<strong>Phòng thủ nhiều lớp (defense in depth):</strong> filter web, method security, ràng buộc DB, HTTPS, giới hạn tốc độ… không tin vào một lớp duy nhất.',
        ]),
        note('Spring Security giúp bạn <strong>làm đúng</strong> phần xác thực và phân quyền, nhưng không tự bảo vệ bạn khỏi mọi lỗ hổng: SQL injection (bài 26), lộ dữ liệu qua DTO (bài 33), cấu hình sai (bài 32), bí mật trong Git (bài 25)… đều vẫn là việc của bạn. Danh sách tham chiếu: <strong>OWASP Top 10</strong> và <strong>OWASP API Security Top 10</strong>.'),

        h('2. Thêm Spring Security và hành vi mặc định'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-security</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-security-test</artifactId>      <!-- Boot 4: cần cho @WithMockUser, jwt() … -->
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        p('Chỉ cần thêm starter, <strong>toàn bộ ứng dụng bị khoá</strong>:'),
        ul([
          'Mọi endpoint (kể cả <code>/error</code>) yêu cầu xác thực.',
          'Có một người dùng <code>user</code> với mật khẩu ngẫu nhiên in ra log (<code>Using generated security password: …</code>).',
          'Bật form login, đăng xuất, HTTP Basic, <strong>CSRF</strong>, bảo vệ session fixation và các header an toàn (HSTS khi dùng HTTPS, <code>X-Content-Type-Options</code>, <code>X-Frame-Options</code>, <code>Cache-Control</code>…).',
        ]),
        code(J`
curl -i http://localhost:8080/api/items            # HTTP/1.1 401
curl -i -u user:<mật khẩu trong log> http://localhost:8080/api/items     # qua được xác thực
`, { lang: 'bash' }),
        warn('Mật khẩu sinh ngẫu nhiên và người dùng <code>user</code> chỉ là cấu hình mặc định để bạn khởi động: <strong>không bao giờ</strong> dùng như thế cho môi trường thật. Ở các phần sau ta thay bằng người dùng thật hoặc token từ nhà cung cấp danh tính.'),

        h('3. Kiến trúc: mọi request đi qua chuỗi filter'),
        p('Spring Security được xây từ các <strong>servlet filter</strong> đứng <em>trước</em> <code>DispatcherServlet</code> (bài 33): request bị chặn hoặc được gắn danh tính trước khi tới controller của bạn.'),
        code(J`
HTTP request
   │
   ▼
FilterChainProxy ─► chọn SecurityFilterChain khớp request (có thể có nhiều chuỗi)
   │   ├─ CorsFilter                         xử lý CORS preflight trước hết (bài 49)
   │   ├─ CsrfFilter                         chặn request ghi thiếu token CSRF (bài 49)
   │   ├─ Bộ lọc XÁC THỰC                    tuỳ cách đăng nhập bạn bật:
   │   │     UsernamePasswordAuthenticationFilter   (form login)
   │   │     BasicAuthenticationFilter              (HTTP Basic)
   │   │     BearerTokenAuthenticationFilter        (JWT/OAuth2, bài 48)
   │   ├─ ExceptionTranslationFilter         đổi lỗi xác thực/phân quyền thành 401/403
   │   └─ AuthorizationFilter                kiểm tra luật authorizeHttpRequests
   ▼
DispatcherServlet ─► Controller (+ method security, bài 50)
`, { lang: 'text' }),
        table(['Khái niệm', 'Vai trò'], [
          ['<code>SecurityContextHolder</code> / <code>SecurityContext</code>', 'Nơi lưu "ai đang gọi" cho luồng hiện tại (gắn với luồng; hoạt động bình thường với virtual thread)'],
          ['<code>Authentication</code>', 'Kết quả xác thực: <em>principal</em> (người dùng), <em>credentials</em>, và <code>GrantedAuthority</code> (quyền/vai trò)'],
          ['<code>GrantedAuthority</code>', 'Một quyền: <code>ROLE_LIBRARIAN</code>, <code>SCOPE_items:read</code>, <code>FACTOR_PASSWORD</code>…'],
          ['<code>UserDetails</code> / <code>UserDetailsService</code>', 'Mô tả người dùng và nơi tải người dùng theo tên (DB, LDAP, bộ nhớ)'],
          ['<code>AuthenticationManager</code> → <code>AuthenticationProvider</code>', 'Bộ máy xác thực: nhận <code>Authentication</code> chưa tin cậy, trả về bản đã tin cậy hoặc ném <code>AuthenticationException</code>'],
          ['<code>PasswordEncoder</code>', 'Băm và so khớp mật khẩu (mục 5)'],
          ['<code>AuthorizationManager</code>', 'Quyết định cho phép/từ chối một request hoặc lời gọi method'],
        ]),
        note('Vai trò (role) chỉ là một <code>GrantedAuthority</code> có tiền tố <code>ROLE_</code>: <code>hasRole("ADMIN")</code> kiểm tra authority <code>ROLE_ADMIN</code>. Mọi cơ chế ở các bài sau (scope OAuth2, yếu tố MFA) đều quy về cùng khái niệm authority này.'),

        h('4. SecurityFilterChain theo phong cách Spring Security 7'),
        code(J`
@Configuration
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http,
                            ProblemDetailAuthenticationEntryPoint entryPoint,
                            ProblemDetailAccessDeniedHandler deniedHandler) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/actuator/health/**", "/actuator/info").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/items", "/api/items/*").permitAll()
                .requestMatchers("/api/reports/**").hasRole("LIBRARIAN")
                .requestMatchers("/api/**").authenticated()
                .anyRequest().denyAll())                                      // mặc định từ chối mọi thứ còn lại
            .httpBasic(Customizer.withDefaults())                             // tạm thời, bài 48 thay bằng JWT
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable())                                     // API stateless không dùng cookie: xem bài 49
            .exceptionHandling(e -> e
                .authenticationEntryPoint(entryPoint)                         // 401 dạng Problem Details
                .accessDeniedHandler(deniedHandler));                         // 403 dạng Problem Details
        return http.build();
    }
}
`, { title: 'SecurityConfig.java' }),
        ul([
          '<strong>Luật khớp theo thứ tự, luật đầu tiên khớp thắng.</strong> Đặt luật cụ thể trước, tổng quát sau, và <code>anyRequest()</code> cuối cùng. Đặt <code>permitAll()</code> chung chung trước một luật hẹp sẽ vô hiệu hoá luật hẹp đó.',
          '<strong><code>anyRequest().denyAll()</code></strong> (thay vì <code>authenticated()</code>) biến "quên khai báo đường dẫn mới" thành <em>bị chặn</em> thay vì "vô tình mở".',
          '<code>.sessionManagement(STATELESS)</code>: Spring Security không tạo/dùng <code>HttpSession</code>; mỗi request phải tự mang thông tin xác thực (token, bài 48).',
          '<code>HttpMethod</code> trong <code>requestMatchers</code> để phân biệt đọc (công khai) và ghi (cần đăng nhập) trên cùng đường dẫn.',
        ]),
        h3('Spring Security 7: những gì đã đổi'),
        table(['Spring Security 6.x', 'Spring Security 7'], [
          ['<code>http.csrf().disable().and().…</code> (nối bằng <code>and()</code>)', '<code>and()</code> <strong>đã bị gỡ</strong>: chỉ dùng lambda <code>http.csrf(c -> c.disable())</code>'],
          ['<code>authorizeRequests(...)</code>', 'Đã gỡ: dùng <code>authorizeHttpRequests(...)</code>'],
          ['<code>MvcRequestMatcher</code>, <code>AntPathRequestMatcher</code>', 'Đã gỡ: dùng <code>PathPatternRequestMatcher</code> (và <code>requestMatchers("…")</code> như trên)'],
          ['<code>AuthorizationManager#check</code>', 'Thay bằng <code>AuthorizationManager#authorize</code> (trả <code>AuthorizationResult</code>)'],
          ['<code>AccessDecisionManager</code>, <code>AccessDecisionVoter</code>…', 'Chuyển sang module <code>spring-security-access</code> (chỉ thêm nếu còn dùng)'],
          ['OAuth2 password grant', 'Đã gỡ'],
          ['Spring Authorization Server, Kerberos extension (dự án riêng)', 'Đã <strong>nhập vào</strong> Spring Security'],
          ['—', 'Mới: <strong>xác thực đa yếu tố</strong> (<code>FactorGrantedAuthority</code>, <code>@EnableMultiFactorAuthentication</code>), <code>AuthorizationManagerFactory</code>, <code>csrf.spa()</code>, các <code>PasswordEncoder</code> dựa trên Password4j, Jackson 3 cho serialization của Security'],
        ]),
        note('Spring Security 7 yêu cầu Java 17 trở lên và là bản đi cùng Spring Boot 4. Nhiều bài viết/StackOverflow cũ dùng <code>WebSecurityConfigurerAdapter</code>, <code>antMatchers</code>, <code>.and()</code> hoặc <code>authorizeRequests</code> sẽ <strong>không biên dịch</strong> trên bản mới. Hãy ưu tiên tài liệu có đường dẫn phiên bản (<code>/reference/7.0/…</code>) khi tra cứu.'),
        h3('Nhiều SecurityFilterChain'),
        code(J`
@Bean @Order(1)
SecurityFilterChain api(HttpSecurity http) throws Exception {
    http.securityMatcher("/api/**")                              // chuỗi này chỉ áp dụng cho /api/**
        .authorizeHttpRequests(a -> a.anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(c -> c.disable());
    return http.build();
}

@Bean @Order(2)
SecurityFilterChain web(HttpSecurity http) throws Exception {   // phần còn lại: trang web có session + form login
    http.authorizeHttpRequests(a -> a.requestMatchers("/login", "/css/**").permitAll().anyRequest().authenticated())
        .formLogin(Customizer.withDefaults());
    return http.build();
}
`),

        h('5. Người dùng và mật khẩu'),
        p('<strong>Tuyệt đối không lưu mật khẩu thô.</strong> Lưu <em>băm</em> (hash) bằng thuật toán chậm có chủ đích, có muối (salt) riêng cho mỗi mật khẩu. Spring Security dùng <code>PasswordEncoder</code>:'),
        code(J`
@Bean
PasswordEncoder passwordEncoder() {
    return PasswordEncoderFactories.createDelegatingPasswordEncoder();      // lưu dạng  {id}băm
}

String stored = encoder.encode("matkhau-cua-toi");
// {bcrypt}$2a$10$dXJ3SW6G7P50lGmMkkmwe.20cQQubK3.HZWzG3YB1tlRy.fqvM/BG
boolean ok = encoder.matches("matkhau-cua-toi", stored);                    // true
`),
        ul([
          '<code>DelegatingPasswordEncoder</code> ghi <strong>id thuật toán vào đầu chuỗi băm</strong> (<code>{bcrypt}</code>…), nên bạn có thể <em>đổi thuật toán về sau</em> mà vẫn đăng nhập được với băm cũ.',
          'Độ khó (work factor) nên chỉnh sao cho một lần kiểm tra mật khẩu mất khoảng <strong>1 giây</strong> trên máy chủ thật.',
          '<code>DaoAuthenticationProvider</code> vẫn so khớp với một băm giả khi tên người dùng không tồn tại, để kẻ tấn công không dò được tài khoản nào có thật qua thời gian phản hồi.',
          '<code>User.withDefaultPasswordEncoder()</code> chỉ để demo: tài liệu nói rõ không an toàn cho sản phẩm.',
        ]),
        p('Người dùng thật nằm trong database. Cách tối thiểu là cài <code>UserDetailsService</code>:'),
        code(J`
@Service
class DatabaseUserDetailsService implements UserDetailsService {
    private final AppUserRepository users;
    DatabaseUserDetailsService(AppUserRepository users) { this.users = users; }

    @Override
    public UserDetails loadUserByUsername(String username) {
        AppUser u = users.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("Không tìm thấy người dùng"));   // thông điệp chung chung
        return User.withUsername(u.getUsername())
                .password(u.getPasswordHash())                          // đã là {bcrypt}…
                .roles(u.getRoles().toArray(String[]::new))             // → ROLE_LIBRARIAN…
                .disabled(!u.isEnabled())
                .build();
    }
}
`),
        warn('Ở bài 48–49 bạn sẽ <strong>không tự quản lý mật khẩu nữa</strong>: ủy quyền việc đăng nhập cho một nhà cung cấp danh tính (Keycloak, Entra ID, Auth0…) và API chỉ nhận token. Tự lưu mật khẩu nghĩa là gánh trách nhiệm về đặt lại mật khẩu, khoá tài khoản, phát hiện mật khẩu bị lộ, MFA, nhật ký đăng nhập… Chỉ làm khi thật sự cần.'),

        h('6. 401 và 403 dạng Problem Details'),
        p('Lỗi xác thực/phân quyền xảy ra trong <strong>filter</strong>, <em>trước khi</em> tới controller, nên <code>@RestControllerAdvice</code> (bài 34) <strong>không bắt được</strong>. Bạn phải cấu hình hai thành phần riêng:'),
        code(J`
@Component
class ProblemDetailAuthenticationEntryPoint implements AuthenticationEntryPoint {
    private final JsonMapper mapper;
    ProblemDetailAuthenticationEntryPoint(JsonMapper mapper) { this.mapper = mapper; }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException ex) throws IOException {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Cần đăng nhập hoặc token không hợp lệ");
        pd.setTitle("Chưa xác thực");
        pd.setInstance(URI.create(request.getRequestURI()));
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        mapper.writeValue(response.getWriter(), pd);                   // JsonMapper của Jackson 3: không còn checked exception
    }
}

@Component
class ProblemDetailAccessDeniedHandler implements AccessDeniedHandler {
    private final JsonMapper mapper;
    ProblemDetailAccessDeniedHandler(JsonMapper mapper) { this.mapper = mapper; }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException ex) throws IOException {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này");
        pd.setTitle("Không đủ quyền");
        pd.setInstance(URI.create(request.getRequestURI()));
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        mapper.writeValue(response.getWriter(), pd);
    }
}
`),
        tip('Thông báo lỗi bảo mật nên <strong>chung chung</strong>: "sai tên đăng nhập hoặc mật khẩu", không phải "mật khẩu sai" hay "tài khoản không tồn tại". Thông báo cụ thể giúp kẻ tấn công dò danh sách người dùng (user enumeration).'),

        h('7. Biết ai đang gọi, và kiểm tra quyền theo tài nguyên'),
        code(J`
@GetMapping("/api/me")
MeResponse me(@AuthenticationPrincipal UserDetails user, Authentication authentication) {
    return new MeResponse(user.getUsername(),
            authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority).sorted().toList());
}
`),
        p('Kiểm tra theo <em>vai trò</em> là chưa đủ. Lỗ hổng số một trong OWASP API Top 10 là <strong>Broken Object Level Authorization (BOLA / IDOR)</strong>: người dùng A đổi id trong URL để xem dữ liệu của người dùng B.'),
        code(J`
// SAI: chỉ cần đăng nhập là xem được MỌI khoản mượn nếu đoán đúng id
@GetMapping("/api/loans/{id}")
LoanResponse get(@PathVariable UUID id) { return loanService.get(id); }

// ĐÚNG: kiểm tra chủ sở hữu trong service (hoặc bằng method security, bài 50)
@Transactional(readOnly = true)
public LoanResponse get(UUID id, Authentication auth) {
    Loan loan = loans.findWithDetailsById(id).orElseThrow(() -> new LoanNotFoundException(id));
    boolean librarian = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_LIBRARIAN"));
    if (!librarian && !loan.getMember().getUsername().equals(auth.getName())) {
        throw new LoanNotFoundException(id);                 // 404 chứ không phải 403: không tiết lộ khoản mượn đó có tồn tại
    }
    return LoanResponse.from(loan);
}
`),
        warn('Mọi endpoint nhận <strong>id của tài nguyên</strong> đều phải tự hỏi: "người gọi có quyền với <em>tài nguyên này</em> không?" chứ không chỉ "người gọi có đăng nhập không?". Hãy viết test cho trường hợp "người dùng B đọc dữ liệu của A" (bài 59).'),

        h('8. Kiểm thử nhanh'),
        code(J`
@WebMvcTest(ItemController.class)
@Import(SecurityConfig.class)
class ItemSecurityTest {

    @Autowired MockMvc mvc;

    @Test
    void anonymousCanReadItems() throws Exception {
        mvc.perform(get("/api/items")).andExpect(status().isOk());
    }

    @Test
    void anonymousCannotCreate() throws Exception {
        mvc.perform(post("/api/items").contentType("application/json").content("{}"))
           .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "MEMBER")
    void memberCannotSeeReports() throws Exception {
        mvc.perform(get("/api/reports/overdue")).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "LIBRARIAN")
    void librarianCanSeeReports() throws Exception {
        mvc.perform(get("/api/reports/overdue")).andExpect(status().isOk());
    }
}
`),
        note('<code>@WithMockUser</code> cần test starter <code>spring-boot-starter-security-test</code> ở Boot 4. Bài 59 sẽ đi sâu vào kiểm thử và dùng <code>RestTestClient</code>; Spring Security 7 cũng thêm <code>SecurityMockMvcResultMatchers.withAuthorities(…)</code> để kiểm tra quyền của người dùng trong kết quả.'),
      ],
      summary: [
        '401 = chưa xác thực; 403 = không đủ quyền. Mặc định từ chối, đặc quyền tối thiểu, phòng thủ nhiều lớp.',
        'Request đi qua chuỗi filter của Spring Security trước controller; <code>SecurityContext</code> giữ danh tính; role chỉ là authority có tiền tố <code>ROLE_</code>.',
        'Spring Security 7: chỉ lambda (không <code>and()</code>), <code>authorizeHttpRequests</code>, <code>requestMatchers</code>; luật khớp theo thứ tự và kết thúc bằng <code>anyRequest().denyAll()</code>.',
        'Băm mật khẩu bằng <code>DelegatingPasswordEncoder</code>; thông báo lỗi chung chung; lỗi trong filter cần entry point/handler riêng để trả Problem Details.',
        'Luôn kiểm tra quyền theo từng tài nguyên (chống BOLA/IDOR), không chỉ theo vai trò.',
      ],
      exercises: [
        { title: 'Khoá và mở API', desc: 'Thêm Spring Security vào Library API. Quan sát toàn bộ API bị chặn, rồi viết <code>SecurityFilterChain</code> cho phép <code>GET /api/items/**</code> và <code>/actuator/health</code> công khai, <code>/api/reports/**</code> cho <code>LIBRARIAN</code>, mọi thứ khác <code>authenticated()</code>, còn lại <code>denyAll()</code>. Dùng HTTP Basic với hai người dùng trong bộ nhớ.', hint: 'Bộ nhớ: <code>InMemoryUserDetailsManager</code> với mật khẩu đã băm bằng <code>PasswordEncoder</code>; tuyệt đối không dùng <code>withDefaultPasswordEncoder</code> cho code thật.' },
        { title: 'Thứ tự luật', desc: 'Đặt <code>.requestMatchers("/api/**").permitAll()</code> <em>trước</em> luật <code>/api/reports/**</code> và chứng minh báo cáo bị lộ công khai. Sửa thứ tự và viết test chống tái phạm.', hint: 'Luật đầu tiên khớp thắng. Đây là lỗi cấu hình rất phổ biến.' },
        { title: '401 và 403 đẹp', desc: 'Cài <code>ProblemDetailAuthenticationEntryPoint</code> và <code>ProblemDetailAccessDeniedHandler</code>. Kiểm chứng bằng curl rằng phản hồi có <code>application/problem+json</code>, và giải thích vì sao <code>@RestControllerAdvice</code> không xử lý được hai lỗi này.', hint: 'Vì lỗi xảy ra trong chuỗi filter, trước DispatcherServlet.' },
        { title: 'Săn BOLA', desc: 'Tạo hai hội viên, mỗi người có khoản mượn riêng. Chứng minh hội viên A gọi <code>GET /api/loans/{id của B}</code> lấy được dữ liệu khi chưa có kiểm tra chủ sở hữu; sau đó sửa (trả 404) và viết test.', hint: 'Test với hai <code>@WithMockUser(username = "a")</code> / <code>"b"</code>.' },
      ],
      quiz: [
        { q: 'Người dùng đã đăng nhập nhưng không phải thủ thư gọi <code>/api/reports</code>. Nên trả mã nào?', options: ['401', '403', '404', '500'], answer: 1, explain: 'Đã xác thực (biết là ai) nhưng không đủ quyền → 403. 401 dành cho chưa xác thực.' },
        { q: 'Vì sao nên kết thúc cấu hình bằng <code>anyRequest().denyAll()</code>?', options: ['Chạy nhanh hơn', 'Đường dẫn mới quên khai báo sẽ bị chặn thay vì vô tình bị mở', 'Bắt buộc theo Spring', 'Để bật CSRF'], answer: 1, explain: 'Mặc định từ chối là nguyên tắc cốt lõi; thêm quyền một cách tường minh.' },
        { q: 'Điều nào KHÔNG còn đúng ở Spring Security 7?', options: ['Dùng lambda <code>http.csrf(c -> c.disable())</code>', 'Nối cấu hình bằng <code>.and()</code>', 'Dùng <code>authorizeHttpRequests</code>', 'Dùng <code>requestMatchers</code>'], answer: 1, explain: '<code>and()</code> và <code>authorizeRequests</code> đã bị gỡ ở bản 7.' },
        { q: 'BOLA/IDOR là gì?', options: ['Lỗi biên dịch', 'Người dùng truy cập được dữ liệu của người khác chỉ bằng cách đổi id, vì thiếu kiểm tra quyền theo từng tài nguyên', 'Lỗi mã hoá mật khẩu', 'Lỗi CORS'], answer: 1, explain: 'Kiểm tra vai trò là chưa đủ: phải kiểm tra người gọi có quyền với tài nguyên cụ thể.' },
      ],
    },

    /* ───────────────────────── BÀI 48 ───────────────────────── */
    48: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Hiểu cấu trúc và giới hạn của JWT; phân biệt session và token',
        'Nắm các vai trò và luồng của OAuth2 và OpenID Connect (Authorization Code + PKCE, Client Credentials)',
        'Cấu hình Spring Boot làm Resource Server xác thực JWT; ánh xạ scope/role thành authority',
        'Kiểm tra audience/issuer; xử lý 401/403; kiểm thử với jwt() mock',
        'Biết các sai lầm phổ biến khi dùng JWT',
      ],
      blocks: [
        h('1. Session hay token?'),
        table(['', 'Session (cookie)', 'Token (JWT) trong header'], [
          ['Trạng thái', 'Server nhớ phiên (bộ nhớ/Redis)', 'Server <strong>không nhớ gì</strong>: token tự chứa thông tin và chữ ký'],
          ['Mở rộng', 'Cần chia sẻ session giữa các instance', 'Dễ: instance nào cũng xác thực được'],
          ['Thu hồi', 'Dễ: xoá session', 'Khó: token hợp lệ đến khi hết hạn'],
          ['Hợp với', 'Ứng dụng web render phía server', 'API, SPA, mobile, microservices'],
          ['Rủi ro chính', 'CSRF (bài 49)', 'Lộ token (XSS, log); không thu hồi được tức thì'],
        ]),
        h('2. JWT: JSON Web Token'),
        code(J`
eyJhbGciOiJSUzI1NiIsImtpZCI6IjEyMyJ9 . eyJpc3MiOiJodHRwOi8vLi4uIiwic3ViIjoiMjFh... . kB9w0s...
└────────── header ──────────────┘   └──────────────── payload ─────────────────┘   └ chữ ký ┘

header : { "alg": "RS256", "kid": "123" }           thuật toán ký, khoá nào dùng
payload: { "iss": "http://localhost:8081/realms/library",   ai cấp token
           "sub": "21a4…",                                  chủ thể (người dùng)
           "aud": "library-api",                            token dành cho ai
           "exp": 1796400000, "iat": 1796399700,            hết hạn / phát hành
           "scope": "openid profile items:read",
           "realm_access": { "roles": ["MEMBER"] } }
chữ ký : ký bằng khoá riêng của máy chủ cấp token; ai có khoá công khai thì kiểm tra được
`, { lang: 'text' }),
        ul([
          'JWT thường là <strong>JWS</strong> (<em>được ký</em>, không được mã hoá). Header và payload chỉ là <strong>Base64URL</strong>: <em>ai cũng đọc được</em>. Đừng bao giờ đặt mật khẩu, số thẻ hay dữ liệu bí mật vào token.',
          'Chữ ký đảm bảo <strong>tính toàn vẹn</strong> (không bị sửa) và <strong>nguồn gốc</strong> (do ai ký), không đảm bảo bí mật.',
          '<strong>RS256 (bất đối xứng):</strong> máy chủ cấp token giữ khoá riêng, các API chỉ cần khoá công khai (tải từ JWKS). <strong>HS256 (đối xứng):</strong> mọi bên cùng giữ một khoá bí mật: kém an toàn khi có nhiều dịch vụ.',
          'Các claim chuẩn: <code>iss</code> (người cấp), <code>sub</code> (chủ thể), <code>aud</code> (đối tượng nhận), <code>exp</code>/<code>nbf</code>/<code>iat</code> (thời gian), <code>jti</code> (id token).',
        ]),
        warn('Đừng dán token thật vào các trang web giải mã công khai. Để xem nội dung token trên máy bạn: <code>echo "&lt;phần giữa&gt;" | base64 -d</code> (có thể cần thêm <code>=</code> cho đủ độ dài), hoặc dùng công cụ cục bộ.'),
        tip('<strong>Access token</strong> nên sống <em>ngắn</em> (vài phút đến 1 giờ) để giảm thiệt hại khi bị lộ. Phiên đăng nhập dài được duy trì bằng <strong>refresh token</strong> (lưu cẩn thận, có thể thu hồi) để xin access token mới.'),

        h('3. OAuth2 và OpenID Connect'),
        p('<strong>OAuth2</strong> là giao thức <em>uỷ quyền</em>: cho phép một ứng dụng truy cập tài nguyên thay mặt người dùng mà không cần biết mật khẩu. <strong>OpenID Connect (OIDC)</strong> là lớp xác thực đặt trên OAuth2: thêm <em>ID token</em> cho biết người dùng là ai.'),
        table(['Vai trò', 'Là ai', 'Ví dụ'], [
          ['<strong>Resource Owner</strong>', 'Người dùng sở hữu dữ liệu', 'Hội viên An'],
          ['<strong>Client</strong>', 'Ứng dụng muốn truy cập dữ liệu', 'Web SPA, ứng dụng di động, một dịch vụ khác'],
          ['<strong>Authorization Server</strong>', 'Xác thực người dùng và cấp token', 'Keycloak, Entra ID, Auth0, Okta, Spring Authorization Server'],
          ['<strong>Resource Server</strong>', 'API bảo vệ dữ liệu, kiểm tra token', '<strong>Library API của bạn</strong>'],
        ]),
        code(J`
Authorization Code + PKCE  (người dùng đăng nhập trên SPA / mobile / web)

 Người dùng ──► Client ──(1) chuyển hướng + code_challenge──► Authorization Server (trang đăng nhập)
                                                                  │ (2) người dùng đăng nhập, đồng ý
 Client ◄──────(3) chuyển hướng về kèm "code" ────────────────────┘
 Client ──(4) đổi code + code_verifier ──► Authorization Server ──► access_token (+ id_token, refresh_token)
 Client ──(5) GET /api/loans   Authorization: Bearer <access_token> ──► Resource Server (API của bạn)
`, { lang: 'text' }),
        table(['Grant', 'Dùng khi', 'Ghi chú'], [
          ['<strong>Authorization Code + PKCE</strong>', 'Có người dùng thao tác (SPA, mobile, web)', 'Lựa chọn mặc định cho ứng dụng có người dùng. PKCE chống bị đánh cắp <em>code</em>'],
          ['<strong>Client Credentials</strong>', 'Dịch vụ gọi dịch vụ, không có người dùng', 'Client có <code>client_id</code> + <code>client_secret</code> (hoặc chứng chỉ)'],
          ['<strong>Refresh Token</strong>', 'Xin access token mới không cần đăng nhập lại', 'Bảo vệ cẩn thận, nên xoay vòng'],
          ['<s>Password</s>, <s>Implicit</s>', 'Không dùng', 'Spring Security 7 đã <strong>gỡ</strong> password grant; Implicit bị loại bỏ vì không an toàn'],
        ]),
        note('<strong>Đừng tự viết hệ thống đăng nhập và cấp token</strong> nếu không bắt buộc: dùng một nhà cung cấp danh tính (Keycloak ở bài 49, hoặc dịch vụ đám mây). Nếu thật sự phải tự vận hành máy chủ uỷ quyền, <em>Spring Authorization Server</em> nay là một phần của Spring Security 7 (bật PKCE mặc định). Việc của API ở bài này đơn giản hơn nhiều: <strong>chỉ kiểm tra token</strong>.'),

        h('4. Spring Boot làm Resource Server (JWT)'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-security-oauth2-resource-server</artifactId>     <!-- Boot 4: tên mới -->
</dependency>
`, { lang: 'xml' }),
        code(J`
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: http://localhost:8081/realms/library          # Spring tự khám phá khoá công khai từ đây
          audiences: library-api                                    # token phải dành cho API này (claim "aud")
`, { lang: 'yaml' }),
        ul([
          '<strong><code>issuer-uri</code></strong>: Spring gọi điểm cuối "well-known" của máy chủ cấp token để tìm khoá công khai (JWKS) và kiểm tra claim <code>iss</code> khớp. Việc khám phá được hoãn đến request đầu tiên có JWT, nên API khởi động được dù máy chủ uỷ quyền chưa sẵn sàng.',
          '<strong><code>jwk-set-uri</code></strong>: chỉ định thẳng địa chỉ JWKS nếu không muốn khám phá (<code>issuer-uri</code> vẫn dùng để kiểm tra <code>iss</code>).',
          '<strong><code>audiences</code></strong>: bắt buộc claim <code>aud</code> chứa giá trị này: <em>token cấp cho ứng dụng khác không dùng được ở API của bạn</em>.',
          'Mặc định chỉ tin thuật toán <strong>RS256</strong>; đổi bằng <code>jws-algorithms</code> nếu máy chủ cấp token dùng thuật toán khác.',
        ]),
        code(J`
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    http
        .authorizeHttpRequests(auth -> auth
            .requestMatchers("/actuator/health/**").permitAll()
            .requestMatchers(HttpMethod.GET, "/api/items", "/api/items/*").permitAll()
            .requestMatchers("/api/reports/**").hasRole("LIBRARIAN")
            .requestMatchers("/api/**").authenticated()
            .anyRequest().denyAll())
        .oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()))     // xác thực bằng Bearer JWT
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(csrf -> csrf.disable());                                              // xem bài 49
    return http.build();
}
`, { title: 'Chuỗi filter cho API dùng JWT' }),
        p('Client gửi token trong header; nếu thiếu/sai, Spring trả <code>401</code> kèm header <code>WWW-Authenticate: Bearer …</code>; nếu hợp lệ nhưng thiếu quyền, <code>403</code>:'),
        code(J`
curl -H "Authorization: Bearer eyJhbGciOi..." http://localhost:8080/api/loans
`, { lang: 'bash' }),
        note('Nếu bạn thay <code>BearerTokenAuthenticationEntryPoint</code> mặc định bằng entry point Problem Details của bài 47, hãy giữ lại header <code>WWW-Authenticate: Bearer</code> trong phản hồi 401: client OAuth2 dựa vào nó. Có thể cấu hình trên chính <code>oauth2ResourceServer</code> (<code>.authenticationEntryPoint(…)</code>, <code>.accessDeniedHandler(…)</code>).'),

        h('5. Từ claim của token đến quyền trong Spring'),
        p('Mặc định Spring biến mỗi <strong>scope</strong> trong token thành authority có tiền tố <code>SCOPE_</code> (<code>SCOPE_items:read</code>); <code>Authentication#getName()</code> là claim <code>sub</code>; principal là đối tượng <code>Jwt</code>.'),
        code(J`
import static org.springframework.security.oauth2.core.authorization.OAuth2AuthorizationManagers.hasScope;

.requestMatchers(HttpMethod.POST, "/api/items").access(hasScope("items:write"))
`),
        p('Nhưng máy chủ như Keycloak đặt <strong>vai trò</strong> ở claim khác (<code>realm_access.roles</code>), nên cần một <em>bộ chuyển đổi</em> để <code>hasRole("LIBRARIAN")</code> hoạt động:'),
        code(J`
@Bean
JwtAuthenticationConverter jwtAuthenticationConverter() {
    var scopes = new JwtGrantedAuthoritiesConverter();                    // giữ SCOPE_…

    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
        var authorities = new LinkedHashSet<GrantedAuthority>(scopes.convert(jwt));

        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> roles) {
            roles.forEach(r -> authorities.add(new SimpleGrantedAuthority("ROLE_" + r)));   // LIBRARIAN → ROLE_LIBRARIAN
        }
        return authorities;
    });
    converter.setPrincipalClaimName("preferred_username");                // getName() trả tên đăng nhập thay vì sub
    return converter;
}

// và dùng nó trong chuỗi filter:
.oauth2ResourceServer(o -> o.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())))
`),
        tip('Đặt tên claim, vai trò nhất quán trong toàn hệ thống và <strong>ghi lại</strong> (một tài liệu "hợp đồng token"). Thay đổi tên vai trò ở máy chủ cấp token mà quên cập nhật API là lỗi phổ biến, gây ra mọi người đột nhiên nhận 403.'),
        h3('Tuỳ biến kiểm tra token (JwtDecoder)'),
        code(J`
@Bean
JwtDecoder jwtDecoder(@Value("§{spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer) {
    NimbusJwtDecoder decoder = (NimbusJwtDecoder) JwtDecoders.fromIssuerLocation(issuer);

    OAuth2TokenValidator<Jwt> audience = jwt -> jwt.getAudience().contains("library-api")
            ? OAuth2TokenValidatorResult.success()
            : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Sai audience", null));

    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefaultWithIssuer(issuer), audience));      // mặc định: exp/nbf + iss; thêm aud
    return decoder;
}
`),
        warn('Khi bạn tự khai báo bean <code>JwtDecoder</code>, nó <strong>thay hoàn toàn</strong> bean tự cấu hình của Boot (kể cả thuộc tính <code>audiences</code>). Nếu chỉ cần kiểm tra audience, dùng thuộc tính <code>audiences</code> là đủ, không cần code này.'),

        h('6. Dùng thông tin từ token trong code'),
        code(J`
@GetMapping("/api/loans/mine")
List<LoanResponse> myLoans(@AuthenticationPrincipal Jwt jwt) {
    String username = jwt.getClaimAsString("preferred_username");
    String subject = jwt.getSubject();                      // id ổn định của người dùng ở máy chủ cấp token
    return loanService.findByMemberSubject(subject);
}
`),
        ul([
          '<strong>Khoá định danh nên là <code>sub</code></strong> (bất biến) chứ không phải email/tên đăng nhập (có thể đổi). Lưu <code>sub</code> vào bảng hội viên (<code>members.subject</code>).',
          'Lần đầu một người dùng mới gọi API, bạn có thể <strong>tạo hồ sơ hội viên</strong> từ claim (<em>just-in-time provisioning</em>) hoặc đồng bộ qua sự kiện.',
          'Token chứa <em>quyền tại thời điểm cấp</em>: nếu thu hồi vai trò, token cũ vẫn mang quyền cũ đến khi hết hạn: lý do để access token sống ngắn.',
        ]),

        h('7. OAuth2 Login và Client Credentials (phía client)'),
        p('Khi <em>chính ứng dụng Spring</em> là client (ứng dụng web có giao diện cho người dùng đăng nhập bằng Google/GitHub/Keycloak, hoặc dịch vụ cần gọi API khác):'),
        code(J`
spring:
  security:
    oauth2:
      client:
        registration:
          keycloak:
            client-id: library-web
            client-secret: §{LIBRARY_WEB_SECRET}               # bí mật: từ biến môi trường, không commit (bài 32)
            scope: openid,profile,email
        provider:
          keycloak:
            issuer-uri: http://localhost:8081/realms/library    # Spring khám phá các điểm cuối
`, { lang: 'yaml' }),
        code(J`
http.authorizeHttpRequests(a -> a.anyRequest().authenticated())
    .oauth2Login(Customizer.withDefaults());                     // bật đăng nhập OIDC; URL chuyển hướng: {baseUrl}/login/oauth2/code/{registrationId}
`),
        ul([
          'Khi <code>registrationId</code> trùng một nhà cung cấp phổ biến (Google, GitHub, Facebook, Okta), Spring biết sẵn các URL: chỉ cần <code>client-id</code> và <code>client-secret</code>.',
          'Starter cho phía client: <code>spring-boot-starter-security-oauth2-client</code> (Boot 4).',
          'Gọi dịch vụ khác bằng <strong>Client Credentials</strong>: Spring Security 7 thêm hỗ trợ OAuth2 cho HTTP Service Clients; bài 51 sẽ dùng.',
        ]),
        note('Với SPA (React/Angular/Vue), mô hình phổ biến và an toàn là: SPA đăng nhập qua Authorization Code + PKCE với nhà cung cấp danh tính, nhận access token và gửi tới API của bạn. Mô hình "BFF" (backend-for-frontend) đặt token ở phía server và dùng cookie phiên cho trình duyệt: an toàn hơn trước XSS nhưng cần xử lý CSRF.'),

        h('8. Kiểm thử mà không cần máy chủ uỷ quyền'),
        code(J`
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

@Test
void librarianCanReadReports() throws Exception {
    mvc.perform(get("/api/reports/overdue")
            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_LIBRARIAN"))))
       .andExpect(status().isOk());
}

@Test
void tokenWithoutRoleIsForbidden() throws Exception {
    mvc.perform(get("/api/reports/overdue")
            .with(jwt().jwt(j -> j.subject("user-1").claim("scope", "items:read"))))
       .andExpect(status().isForbidden());
}
`),
        p('<code>jwt()</code> tạo một <code>Authentication</code> JWT giả: bạn kiểm thử luật phân quyền của API mà không cần Keycloak hay chữ ký thật. Đừng quên một nhóm test <strong>tích hợp</strong> thật (Testcontainers + Keycloak, bài 46/59) cho chuỗi đăng nhập → token → API.'),

        h('9. Những sai lầm phổ biến'),
        table(['Sai lầm', 'Hậu quả', 'Cách đúng'], [
          ['Không kiểm tra <code>aud</code> / <code>iss</code>', 'Token của ứng dụng khác dùng được ở API của bạn', 'Đặt <code>issuer-uri</code> và <code>audiences</code>'],
          ['Tin <code>alg</code> trong header tuỳ ý (kể cả <code>none</code>)', 'Kẻ tấn công tự ký token giả', 'Dùng thư viện chuẩn (Nimbus), chỉ cho phép thuật toán mong đợi (mặc định RS256)'],
          ['Đặt dữ liệu nhạy cảm trong JWT', 'Ai cũng đọc được', 'Chỉ đặt định danh và quyền; dữ liệu khác lấy từ API'],
          ['Access token sống rất lâu', 'Token bị lộ dùng được lâu; không thu hồi được', 'Vài phút–1 giờ; dùng refresh token'],
          ['Lưu token trong <code>localStorage</code> mà trang có XSS', 'Mã độc đánh cắp token', 'Chống XSS (CSP, escape), cân nhắc BFF/cookie <code>HttpOnly</code>'],
          ['Tự viết kiểm tra chữ ký/giải mã JWT', 'Dễ sai tinh vi', 'Dùng Spring Security resource server'],
          ['Ghi token vào log hoặc URL', 'Lộ bí mật qua log, proxy, lịch sử trình duyệt', 'Chỉ truyền bằng header; che trong log'],
          ['Dùng vai trò làm khoá phân quyền duy nhất', 'BOLA/IDOR (bài 47)', 'Kết hợp kiểm tra chủ sở hữu theo tài nguyên'],
        ]),
      ],
      summary: [
        'JWT = header.payload.chữ ký; được ký, không được mã hoá; không đặt bí mật; access token ngắn hạn + refresh token.',
        'OAuth2 uỷ quyền, OIDC thêm xác thực. Authorization Code + PKCE cho người dùng; Client Credentials cho dịch vụ; password grant đã bị bỏ.',
        'API là Resource Server: <code>issuer-uri</code>, <code>audiences</code>, <code>oauth2ResourceServer(jwt)</code>; chuyển claim vai trò sang authority bằng <code>JwtAuthenticationConverter</code>.',
        'Dùng <code>sub</code> làm khoá định danh; thiết kế kiểm tra quyền theo tài nguyên; test với <code>jwt()</code>.',
        'Đừng tự viết đăng nhập/cấp token; tránh các sai lầm về aud/iss, alg, thời hạn, lưu trữ token.',
      ],
      exercises: [
        { title: 'Giải phẫu một JWT', desc: 'Lấy một JWT mẫu (sinh ở bài 49 hoặc dùng token thử nghiệm của chính bạn trên máy), tách ba phần, giải mã header và payload bằng dòng lệnh, liệt kê từng claim và ý nghĩa của nó. Thử sửa một chữ trong payload và giải thích vì sao chữ ký sẽ không còn khớp.', hint: 'Phần mã hoá là Base64URL (dùng <code>-</code> và <code>_</code> thay cho <code>+</code> và <code>/</code>).' },
        { title: 'Resource Server', desc: 'Chuyển Library API từ HTTP Basic sang JWT bằng <code>spring-boot-starter-security-oauth2-resource-server</code> và <code>issuer-uri</code> (dùng Keycloak ở bài 49). Gọi API không token, token sai, token đúng, và quan sát 401/403.', hint: 'Xem header <code>WWW-Authenticate</code> trong phản hồi 401 bằng <code>curl -i</code>.' },
        { title: 'Chuyển đổi vai trò Keycloak', desc: 'Cài <code>JwtAuthenticationConverter</code> chuyển <code>realm_access.roles</code> thành <code>ROLE_*</code> để <code>hasRole("LIBRARIAN")</code> hoạt động; viết hai test <code>jwt()</code> (có và không có vai trò).', hint: 'Giữ cả authority <code>SCOPE_*</code> nếu cần.' },
        { title: 'Audience', desc: 'Cấu hình sao cho token cấp cho client khác (<code>aud = other-api</code>) bị API từ chối với 401. Thử bằng <code>audiences</code> trong YAML, rồi bằng <code>JwtDecoder</code> tuỳ chỉnh.', hint: 'Nhớ bean <code>JwtDecoder</code> tự khai báo thay hoàn toàn cấu hình của Boot.' },
      ],
      quiz: [
        { q: 'Vì sao không nên đặt mật khẩu hay dữ liệu bí mật trong JWT?', options: ['JWT quá nhỏ', 'JWT chỉ được ký, không được mã hoá: ai cũng giải mã (Base64URL) và đọc được payload', 'JWT không hỗ trợ chuỗi', 'Vì Spring cấm'], answer: 1, explain: 'Chữ ký bảo đảm toàn vẹn và nguồn gốc, không bảo đảm bí mật.' },
        { q: 'Luồng nào phù hợp khi người dùng đăng nhập trên SPA hoặc ứng dụng di động?', options: ['Client Credentials', 'Password grant', 'Authorization Code + PKCE', 'Không cần luồng nào'], answer: 2, explain: 'Authorization Code + PKCE là mặc định cho ứng dụng có người dùng; password grant đã bị loại bỏ.' },
        { q: 'Thuộc tính <code>audiences</code> của resource server bảo vệ khỏi điều gì?', options: ['Token hết hạn', 'Token được cấp cho một ứng dụng khác bị dùng ở API của bạn', 'Tấn công SQL injection', 'CORS'], answer: 1, explain: 'Claim <code>aud</code> phải chứa giá trị của API bạn; token của dịch vụ khác bị từ chối.' },
        { q: 'Nhược điểm cố hữu của JWT so với session phía server?', options: ['Chậm hơn', 'Khó thu hồi tức thì; token còn hợp lệ cho đến khi hết hạn', 'Không dùng được HTTPS', 'Không có chữ ký'], answer: 1, explain: 'Vì server không nhớ trạng thái: giảm thiểu bằng access token ngắn hạn và refresh token có thể thu hồi.' },
      ],
    },

  });
})();
