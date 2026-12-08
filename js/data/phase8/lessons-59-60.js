(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 59 ───────────────────────── */
    59: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Chọn đúng loại test Spring Boot: test slice (@WebMvcTest…) hay @SpringBootTest, và đúng web environment',
        'Viết test web bằng MockMvc/MockMvcTester và RestTestClient (mới ở Spring Framework 7)',
        'Dùng @MockitoBean / @MockitoSpyBean thay cho @MockBean/@SpyBean đã bị gỡ; hiểu ảnh hưởng tới bộ nhớ đệm ngữ cảnh',
        'Kiểm thử bảo mật, Problem Details, validation và các lỗi',
        'Giữ bộ test nhanh, xác định và dễ bảo trì',
      ],
      blocks: [
        h('1. Bản đồ các loại test trong Spring Boot'),
        code(J`
        ▲  @SpringBootTest + server thật + dịch vụ phụ thuộc thật (Testcontainers)   — ít, chậm, tin cậy cao
       ╱ ╲
      ╱   ╲   @SpringBootTest (MOCK) + MockMvc/RestTestClient                        — vừa
     ╱     ╲
    ╱───────╲ Test slice: @WebMvcTest, @DataJpaTest, @JsonTest, @RestClientTest…    — nhanh, tập trung một tầng
   ╱─────────╲
  ╱ Unit test ╲ JUnit + Mockito/AssertJ thuần, KHÔNG có Spring                      — rất nhanh, nhiều nhất (bài 28)
`, { lang: 'text' }),
        table(['Loại', 'Nạp gì', 'Tốc độ', 'Dùng để kiểm thử'], [
          ['Unit test thuần', 'Không có Spring', 'Mili-giây', 'Logic nghiệp vụ trong service/domain (bài 28)'],
          ['<code>@WebMvcTest</code>', 'Chỉ tầng web (controller, ControllerAdvice, filter, Jackson, security)', 'Nhanh', 'Mapping, validation, JSON, status code, Problem Details, phân quyền theo đường dẫn'],
          ['<code>@DataJpaTest</code>', 'Chỉ JPA + DB (bài 46)', 'Nhanh', 'Repository, truy vấn, ràng buộc, migration'],
          ['<code>@JsonTest</code>, <code>@RestClientTest</code>, <code>@GraphQlTest</code>', 'Một lát cắt hẹp', 'Nhanh', 'Hợp đồng JSON, client HTTP, GraphQL'],
          ['<code>@SpringBootTest</code>', 'Toàn bộ ứng dụng (hoặc gần như)', 'Chậm hơn', 'Luồng đầu-cuối: controller → service → DB, cấu hình thật, bảo mật thật'],
        ]),
        tip('Quy tắc: <strong>dùng test hẹp nhất đủ để chứng minh điều bạn quan tâm</strong>. Kiểm thử validation của DTO không cần khởi động cả ứng dụng và PostgreSQL; kiểm thử "mượn sách đồng thời" thì cần.'),

        h('2. Thiết lập (Spring Boot 4)'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-webmvc-test</artifactId>             <!-- @WebMvcTest, MockMvc… cho ứng dụng web MVC -->
  <scope>test</scope>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-security-test</artifactId>           <!-- @WithMockUser, jwt()… -->
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        ul([
          '<strong>Mỗi công nghệ có test starter riêng</strong> (<code>…-webmvc-test</code>, <code>…-data-jpa-test</code>, <code>…-security-test</code>, <code>…-restclient-test</code>); chúng đã kéo theo <code>spring-boot-starter-test</code> (JUnit, Spring Test, AssertJ, Hamcrest, Mockito, JSONassert, JsonPath, Awaitility), nên bạn chỉ liệt kê test starter của công nghệ mình dùng.',
          'Quy ước package của Boot 4: annotation của slice nằm ở <code>org.springframework.boot.&lt;công nghệ&gt;.test.autoconfigure</code>, ví dụ <code>org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest</code>, <code>org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest</code>, <code>org.springframework.boot.restclient.test.autoconfigure.RestClientTest</code>, <code>org.springframework.boot.graphql.test.autoconfigure.GraphQlTest</code>. Import cũ của Boot 3 (<code>org.springframework.boot.test.autoconfigure.web.servlet…</code>) không còn dùng được: hãy để IDE gợi ý.',
          '<strong>Bạn không cần</strong> <code>@ExtendWith(SpringExtension.class)</code> nữa: các annotation <code>@SpringBootTest</code>, <code>@WebMvcTest</code>… đã bao gồm nó (với JUnit 6, Boot 4).',
        ]),

        h('3. @WebMvcTest — test tầng web'),
        code(J`
@WebMvcTest(ItemController.class)                               // chỉ nạp ItemController + hạ tầng web; KHÔNG nạp @Service, @Repository
@Import({SecurityConfig.class, ApiExceptionHandler.class})     // thêm những gì bạn muốn kiểm thử cùng
class ItemControllerTest {

    @Autowired MockMvcTester mvc;                                // API AssertJ cho MockMvc
    @MockitoBean ItemService items;                              // thay bean thật bằng mock

    @Test
    void returnsItem() {
        given(items.get("b001")).willReturn(new ItemResponse("b001", "Clean Code", List.of("Robert Martin"), true));

        assertThat(mvc.get().uri("/api/items/b001").accept(MediaType.APPLICATION_JSON))
                .hasStatusOk()
                .bodyJson().extractingPath("$.title").isEqualTo("Clean Code");
    }

    @Test
    void returnsProblemDetailWhenNotFound() {
        given(items.get("zzz")).willThrow(new ItemNotFoundException("zzz"));

        assertThat(mvc.get().uri("/api/items/zzz"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson().extractingPath("$.title").isEqualTo("Không tìm thấy tài nguyên");
    }

    @Test
    void rejectsInvalidBody() {
        assertThat(mvc.post().uri("/api/items").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"title\":\"\",\"author\":\"A\",\"loanDays\":500}"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.errors[*].field").asList().contains("title", "loanDays");
    }
}
`, { title: 'ItemControllerTest.java' }),
        ul([
          '<code>MockMvc</code> gọi controller <strong>không qua mạng, không có server thật</strong> nhưng đi qua <code>DispatcherServlet</code>, filter, converter, validation, security, <code>@ControllerAdvice</code>: gần với thật nhưng nhanh.',
          '<code>MockMvcTester</code> là API kiểu AssertJ (<code>assertThat(mvc.get()…).hasStatusOk()…</code>), dễ đọc hơn Hamcrest/<code>andExpect</code> của <code>MockMvc</code> truyền thống; hai kiểu cùng tồn tại. Tên chính xác các assertion (<code>bodyJson().extractingPath(…)</code>, <code>hasStatus</code>…) hãy đối chiếu Javadoc.',
          'Slice <strong>không nạp bean của bạn</strong> ngoài tầng web: mọi phụ thuộc của controller (service) phải được <code>@MockitoBean</code> hoặc test bị lỗi "No qualifying bean".',
          'Bảo mật được nạp theo cấu hình bạn <code>@Import</code>. Kiểm thử cả 401/403 (mục 6).',
        ]),

        h('4. @SpringBootTest và các client kiểm thử'),
        p('<code>@SpringBootTest</code> nạp toàn bộ ứng dụng. Theo mặc định <strong>không khởi động server</strong>:'),
        table(['<code>webEnvironment</code>', 'Hành vi'], [
          ['<code>MOCK</code> (mặc định)', 'Ngữ cảnh web <em>giả</em>, không có server nhúng; dùng cùng <code>@AutoConfigureMockMvc</code> / <code>@AutoConfigureRestTestClient</code>'],
          ['<code>RANDOM_PORT</code>', 'Server nhúng thật trên cổng ngẫu nhiên (tiêm cổng bằng <code>@LocalServerPort</code>)'],
          ['<code>DEFINED_PORT</code>', 'Server thật trên cổng cấu hình (hoặc 8080): dễ đụng cổng, hạn chế dùng'],
          ['<code>NONE</code>', 'Không có môi trường web (test service/batch thuần)'],
        ]),
        warn('Với <code>RANDOM_PORT</code>/<code>DEFINED_PORT</code>, client và server chạy ở <strong>hai luồng khác nhau</strong>: một test <code>@Transactional</code> sẽ <em>không</em> rollback những gì server đã ghi (bài 46). Hãy dọn dữ liệu thủ công (<code>TRUNCATE</code>, <code>@Sql</code>) và đừng dựa vào transaction của test.'),
        h3('RestTestClient (mới ở Spring Framework 7)'),
        p('<code>RestTestClient</code> là client kiểm thử kiểu "fluent" (kế thừa phong cách của <code>WebTestClient</code>) <strong>dùng được cho ứng dụng MVC</strong>, cả khi không có server (chạy trên MockMvc) lẫn với server thật.'),
        code(J`
@SpringBootTest                                                       // MOCK: không server
@AutoConfigureRestTestClient                                          // Boot 4: tiêm RestTestClient chạy trên MockMvc bên dưới
@Import(TestcontainersConfig.class)
class ItemApiTest {

    @Autowired RestTestClient client;

    @Test
    void createsAndReadsItem() {
        client.post().uri("/api/items")
                .header("Authorization", "Bearer librarian")                 // token giả (xem mục 6)
                .contentType(MediaType.APPLICATION_JSON)
                .body(new CreateItemRequest("Clean Code", "Robert Martin", 14))
                .exchange()
                .expectStatus().isCreated()
                .expectHeader().exists("Location")
                .expectBody()
                .jsonPath("$.title").isEqualTo("Clean Code");
    }

    @Test
    void anonymousCannotCreate() {
        client.post().uri("/api/items").contentType(MediaType.APPLICATION_JSON)
                .body(new CreateItemRequest("X", "Y", 7))
                .exchange()
                .expectStatus().isUnauthorized();
    }
}
`, { title: 'ItemApiTest.java' }),
        code(J`
// Cách khác: dùng server thật trên cổng ngẫu nhiên
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class ItemApiServerTest { @Autowired RestTestClient client; … }       // client tự trỏ tới server vừa khởi động

// Tự dựng, không cần Boot
RestTestClient client = RestTestClient.bindToController(new ItemController(itemService)).build();
RestTestClient remote = RestTestClient.bindToServer().baseUrl("http://localhost:8080").build();
`),
        ul([
          '<code>@AutoConfigureRestTestClient</code> nằm ở <code>org.springframework.boot.resttestclient.autoconfigure</code> (module <code>spring-boot-resttestclient</code>). <code>@AutoConfigureWebTestClient</code> tương tự cho <code>WebTestClient</code> (WebFlux, bài 53). <strong>Ở Boot 4, <code>@SpringBootTest</code> không còn tự cung cấp <code>MockMvc</code>/client kiểm thử</strong>: phải thêm các annotation <code>@AutoConfigure…</code> tương ứng.',
          'Các cách tạo: <code>bindToController</code>, <code>bindToApplicationContext</code>, <code>bindToRouterFunction</code>, <code>bindToServer</code>; có <code>expectStatus()</code>, <code>expectHeader()</code>, <code>expectBody()</code>, <code>jsonPath</code>, <code>returnResult()</code>, <code>expectAll</code> (kiểm tra mềm); phiên bản cho AssertJ qua <code>RestTestClientResponse</code>. Tên phương thức chính xác nên được kiểm tra với Javadoc Spring Framework 7.1.',
          '<strong>API versioning</strong> (bài 35): client kiểm thử cần được cấu hình <code>ApiVersionInserter</code> để gắn header phiên bản; với test dựng thẳng ngữ cảnh ứng dụng thì phía server dùng đúng cấu hình thật.',
          '<code>TestRestTemplate</code> ở Boot 4 đã chuyển package (<code>org.springframework.boot.resttestclient.TestRestTemplate</code>) và cần cấu hình riêng; mã mới nên ưu tiên <code>RestTestClient</code>.',
        ]),

        h('5. @MockitoBean và @MockitoSpyBean'),
        note('Ở Boot 4, <code>@MockBean</code> và <code>@SpyBean</code> đã bị gỡ: dùng <code>@MockitoBean</code> / <code>@MockitoSpyBean</code> của Spring Framework (package <code>org.springframework.test.context.bean.override.mockito</code>; để IDE gợi ý import).'),
        code(J`
@WebMvcTest(LoanController.class)
class LoanControllerTest {

    @MockitoBean LoanService loans;                      // mock thay thế (hoặc tạo mới nếu chưa có bean)
    @MockitoSpyBean Clock clock;                         // bọc bean thật để theo dõi / ghi đè một phần

    @Test
    void borrowDelegatesToService() {
        given(loans.borrow(any(), any())).willReturn(sampleLoan());
        …
        then(loans).should().borrow(memberId, itemId);
    }
}
`),
        ul([
          'Có thể đặt trên <strong>field</strong> (mọi mức truy cập), <strong>tham số constructor</strong> của lớp test, hoặc ở <strong>cấp lớp</strong> (<code>@MockitoBean(types = {A.class, B.class})</code>); đặt trong lớp <code>@Configuration</code> không được hỗ trợ.',
          '<code>@MockitoBean</code>: thay bean cùng kiểu/tên bằng mock (nếu chưa có bean thì tạo mới); <code>@MockitoSpyBean</code>: bọc bean <em>hiện có</em> (phải có đúng một ứng viên). Cả hai biến bean không phải singleton thành singleton.',
          '<strong>Method <code>@Cacheable</code> làm khó việc stub</strong>: lời gọi có thể đi qua proxy cache. Gỡ proxy bằng <code>AopTestUtils.getUltimateTargetObject(...)</code> hoặc dùng cache giả (<code>NoOpCacheManager</code>) trong test.',
          '<strong>Tác động tới hiệu năng:</strong> mỗi tổ hợp <code>@MockitoBean</code> khác nhau tạo một <em>ngữ cảnh Spring mới</em> (mục 7). Đừng rải mock khác nhau ở mọi lớp test.',
        ]),

        h('6. Kiểm thử bảo mật, lỗi và validation'),
        code(J`
// Token giả cho test toàn ứng dụng: thay JwtDecoder để không cần Keycloak
@TestConfiguration(proxyBeanMethods = false)
class FakeJwtConfig {
    @Bean
    JwtDecoder jwtDecoder() {
        return token -> switch (token) {
            case "librarian" -> jwt("binh-sub", "ROLE_LIBRARIAN");
            case "member"    -> jwt("an-sub", "ROLE_MEMBER");
            default -> throw new BadJwtException("token không hợp lệ");
        };
    }

    private static Jwt jwt(String subject, String role) {
        return Jwt.withTokenValue("t").header("alg", "none").subject(subject)
                .claim("realm_access", Map.of("roles", List.of(role.replace("ROLE_", ""))))
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300)).build();
    }
}
`),
        table(['Cần kiểm thử', 'Cách làm', 'Kỳ vọng'], [
          ['Khách không đăng nhập', 'Không gửi <code>Authorization</code>', '401 + <code>application/problem+json</code>'],
          ['Sai vai trò', 'Token <code>member</code> gọi <code>/api/reports/**</code>', '403'],
          ['<strong>Truy cập trái tài nguyên</strong> (BOLA, bài 47)', 'Member A đọc khoản mượn của B', '403/404 theo chính sách đã chọn'],
          ['Validation', 'Body sai ràng buộc', '400 + danh sách <code>errors</code>'],
          ['Lỗi nghiệp vụ', 'Mượn tài liệu đang bị mượn', '409 Problem Details'],
          ['Phiên bản API', 'Gửi <code>API-Version: 1.0</code> / <code>1.1</code> / thiếu / lạ', 'Nội dung khác nhau; lạ → 400'],
          ['Lỗi 500', 'Service ném <code>RuntimeException</code> bất ngờ', 'Problem Details chung chung, <strong>không</strong> lộ stack trace'],
        ]),
        warn('<strong>Test dương ("người có quyền vào được") không đủ.</strong> Một cấu hình bảo mật bị bỏ sót vẫn qua mọi test dương. Mỗi quy tắc phải có test <em>âm</em> ("người không có quyền bị chặn"), và có test chứng minh đường dẫn mới không khai báo bị <code>denyAll</code> (bài 47).'),

        h('7. Bộ nhớ đệm ngữ cảnh và tốc độ bộ test'),
        p('Khởi động một ngữ cảnh Spring tốn vài giây. Spring <strong>cache ngữ cảnh</strong> giữa các lớp test: các lớp có cùng "khoá cấu hình" dùng chung một ngữ cảnh đã khởi động.'),
        ul([
          'Khoá phụ thuộc vào: lớp cấu hình, <code>@ActiveProfiles</code>, <code>@TestPropertySource</code>/<code>properties</code>, <code>@MockitoBean</code>/<code>@MockitoSpyBean</code> đang dùng, <code>@Import</code>, <code>@DynamicPropertySource</code>…',
          '<strong>Mỗi tổ hợp khác nhau là một ngữ cảnh mới.</strong> 30 lớp test mỗi lớp có bộ <code>@MockitoBean</code> khác nhau = 30 lần khởi động. Gom các test cần cùng mock vào cùng lớp/lớp cha, hoặc dùng test slice.',
          '<strong>Tránh <code>@DirtiesContext</code></strong> (bỏ ngữ cảnh khỏi cache): nó khiến mọi lớp tiếp theo phải khởi động lại. Chỉ dùng khi thật sự đổi trạng thái không dọn được.',
          'Dùng chung <code>TestcontainersConfig</code> (bài 46) qua <code>@Import</code> để cả bộ test chỉ có một PostgreSQL và ít ngữ cảnh khác nhau.',
          'Cấu hình tạm thời cho một test: <code>@SpringBootTest(properties = "…")</code>, <code>@TestPropertySource</code>, <code>@DynamicPropertySource</code> (bài 46), hoặc <code>TestPropertyValues</code>; <code>@TestConfiguration</code> thêm bean cho test (lớp lồng nhau được dùng <em>thêm</em> vào cấu hình chính, lớp <code>@Configuration</code> lồng nhau thì <em>thay thế</em>).',
        ]),
        code(J`
# Xem số lần ngữ cảnh được khởi động: bật log của cache ngữ cảnh trong src/test/resources/application.yml
logging:
  level:
    org.springframework.test.context.cache: DEBUG
`, { lang: 'yaml' }),

        h('8. Thói quen giữ test bền vững'),
        ul([
          '<strong>Kiểm thử hành vi quan sát được</strong> (HTTP trả gì, DB ghi gì, sự kiện nào được phát), không kiểm thử chi tiết cài đặt.',
          '<strong>Dữ liệu test rõ ràng:</strong> dùng builder/factory (<code>ItemFixtures.aBook()</code>), mỗi test tự tạo dữ liệu nó cần; đừng phụ thuộc dữ liệu do test khác để lại.',
          '<strong>Xác định (deterministic):</strong> <code>Clock</code> cố định, id/ngẫu nhiên có seed, không <code>Thread.sleep</code>: dùng Awaitility cho bất đồng bộ (bài 55).',
          '<strong>Test hỏng ngẫu nhiên (flaky)</strong> phải sửa ngay hoặc cô lập: chúng phá vỡ niềm tin vào cả bộ test. Nguyên nhân thường gặp: thứ tự chạy, thời gian, bất đồng bộ, dữ liệu dùng chung, cổng cố định.',
          '<strong>Bắt log trong test</strong> bằng <code>OutputCaptureExtension</code> khi cần kiểm tra thông điệp log quan trọng: <code>void test(CapturedOutput output) { … assertThat(output).contains("…"); }</code>.',
          '<strong>Độ phủ (JaCoCo)</strong> chỉ ra vùng chưa test; <strong>mutation testing</strong> (PIT) kiểm tra xem test có thật sự bắt lỗi (đổi <code>&gt;</code> thành <code>&gt;=</code> mà test vẫn xanh nghĩa là test yếu).',
          'Đặt tên: <code>*Test</code> (unit/slice, chạy ở phase <code>test</code>) và <code>*IT</code> (tích hợp, phase <code>verify</code> với Failsafe, bài 28).',
        ]),
      ],
      summary: [
        'Chọn test hẹp nhất đủ chứng minh điều cần: unit → slice (<code>@WebMvcTest</code>, <code>@DataJpaTest</code>…) → <code>@SpringBootTest</code>.',
        'Boot 4: test starter theo công nghệ; slice ở <code>org.springframework.boot.&lt;tech&gt;.test.autoconfigure</code>; <code>@SpringBootTest</code> không còn tự có MockMvc/client: thêm <code>@AutoConfigureMockMvc</code>/<code>@AutoConfigureRestTestClient</code>.',
        '<code>MockMvcTester</code> và <code>RestTestClient</code> cho test web; <code>@MockitoBean</code>/<code>@MockitoSpyBean</code> thay <code>@MockBean</code>/<code>@SpyBean</code>.',
        'Mỗi quy tắc bảo mật cần test âm; test BOLA; Problem Details; validation; không lộ stack trace.',
        'Ngữ cảnh Spring được cache theo cấu hình: tránh <code>@DirtiesContext</code> và rải mock khác nhau; giữ test xác định, dữ liệu tự chứa, không flaky.',
      ],
      exercises: [
        { title: '@WebMvcTest cho ItemController', desc: 'Viết test slice kiểm tra: 200 + JSON, 404 Problem Details, 400 với danh sách <code>errors</code>, 401 cho khách khi POST. Dùng <code>@MockitoBean</code> cho service và <code>@Import</code> cấu hình bảo mật và advice.', hint: 'Nếu thiếu bean, đọc lỗi "No qualifying bean": thêm <code>@MockitoBean</code> hoặc <code>@Import</code> đúng lớp.' },
        { title: 'RestTestClient end-to-end', desc: 'Viết một test <code>@SpringBootTest</code> + <code>@AutoConfigureRestTestClient</code> + Testcontainers PostgreSQL chạy luồng: tạo tài liệu → tạo hội viên → mượn → kiểm tra 409 khi mượn lại → trả. Dùng <code>FakeJwtConfig</code> cho token.', hint: 'Dọn dữ liệu giữa các test bằng <code>TRUNCATE</code>.' },
        { title: 'Bộ test bảo mật', desc: 'Lập bảng "ai được làm gì" từ <code>SecurityConfig</code>, rồi viết test tham số hoá (<code>@ParameterizedTest</code>) cho từng ô: (vai trò × đường dẫn × method) → status mong đợi. Thêm test BOLA.', hint: 'Dùng <code>@MethodSource</code> sinh các tổ hợp.' },
        { title: 'Đếm ngữ cảnh', desc: 'Bật log <code>org.springframework.test.context.cache</code> và đếm số lần ngữ cảnh được khởi động trong bộ test của bạn. Gom các <code>@MockitoBean</code> để giảm số ngữ cảnh và đo thời gian bộ test trước/sau.', hint: 'Tìm "Storing ApplicationContext" trong log; mỗi dòng là một ngữ cảnh mới.' },
      ],
      quiz: [
        { q: 'Ở Spring Boot 4, thay thế cho <code>@MockBean</code> là gì?', options: ['<code>@SpyBean</code>', '<code>@MockitoBean</code> (và <code>@MockitoSpyBean</code>)', '<code>@Mock</code>', '<code>@InjectMocks</code>'], answer: 1, explain: '<code>@MockBean</code>/<code>@SpyBean</code> đã bị gỡ; dùng các annotation của Spring Framework.' },
        { q: 'Vì sao rải <code>@MockitoBean</code> khác nhau ở nhiều lớp test làm bộ test chậm?', options: ['Mock rất chậm', 'Mỗi tổ hợp khác nhau tạo một ngữ cảnh Spring mới (không dùng lại được từ cache)', 'Mockito chạy tuần tự', 'Do thiếu Docker'], answer: 1, explain: 'Khoá cache ngữ cảnh gồm cả tập bean bị override.' },
        { q: 'Với <code>@SpringBootTest(webEnvironment = RANDOM_PORT)</code>, test <code>@Transactional</code> có rollback dữ liệu server ghi không?', options: ['Có', 'Không: client và server chạy ở hai luồng khác nhau', 'Chỉ khi readOnly', 'Chỉ với H2'], answer: 1, explain: 'Phải dọn dữ liệu thủ công.' },
        { q: 'Vì sao cần test âm cho bảo mật?', options: ['Để tăng độ phủ', 'Cấu hình sai (mở nhầm) vẫn qua mọi test dương; chỉ test âm chứng minh được việc bị chặn', 'Vì Spring yêu cầu', 'Để chạy nhanh'], answer: 1, explain: 'Bảo mật là "mặc định từ chối": phải chứng minh điều bị chặn thật sự bị chặn.' },
      ],
    },

    /* ───────────────────────── BÀI 60 ───────────────────────── */
    60: {
      time: '130 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vì sao test tích hợp giữa các dịch vụ thường vỡ và contract testing giải quyết ra sao',
        'Phân biệt consumer-driven và provider-driven contract; biết Pact và Spring Cloud Contract',
        'Viết test hợp đồng cho IsbnLookup (consumer) và xác minh phía provider bằng Pact JUnit 5',
        'Xây chiến lược test tích hợp: Testcontainers, WireMock, môi trường tích hợp, đối chiếu kim tự tháp',
      ],
      blocks: [
        h('1. Bài toán: kiểm thử giao tiếp giữa các dịch vụ'),
        p('Library API gọi isbn-service (bài 51) và nhận sự kiện từ Kafka (bài 55). Bạn đã kiểm thử phía mình bằng <em>mock/WireMock</em> do chính bạn viết. Vấn đề: <strong>mock có thể không giống thật</strong>. Isbn-service đổi tên trường <code>bookTitle</code> thành <code>title</code>, test của bạn vẫn xanh (vì mock cũ), còn production hỏng.'),
        table(['Cách kiểm thử', 'Ưu', 'Nhược'], [
          ['<strong>Mock tự viết</strong>', 'Nhanh, đơn giản', 'Có thể lệch so với dịch vụ thật mà không ai biết'],
          ['<strong>Test end-to-end</strong> với mọi dịch vụ thật', 'Phát hiện được sai lệch', 'Chậm, mong manh, khó debug, cần triển khai đủ mọi thứ; một dịch vụ hỏng làm đỏ mọi thứ'],
          ['<strong>Contract testing</strong>', 'Bắt được sai lệch hợp đồng, nhanh, chạy độc lập từng dịch vụ', 'Cần kỷ luật và công cụ; chỉ kiểm tra <em>giao diện</em>, không kiểm tra nghiệp vụ end-to-end'],
        ]),

        h('2. Contract testing'),
        p('<strong>Hợp đồng (contract)</strong> là thoả thuận về cách hai dịch vụ giao tiếp: yêu cầu nào thì nhận phản hồi nào. Kiểm thử hợp đồng đảm bảo <em>cả hai bên cùng tuân theo một hợp đồng</em>, mỗi bên kiểm thử <strong>độc lập</strong>:'),
        code(J`
 CONSUMER (Library API)                         HỢP ĐỒNG                         PROVIDER (isbn-service)
 ───────────────────────                  ────────────────────                  ──────────────────────
 Test: "khi tôi GET /books/9780132350884   file pact / contract                   Test: replay từng tương tác
 tôi mong nhận {isbn13, bookTitle}"  ───►  (JSON mô tả tương tác)  ───►           trong hợp đồng vào provider THẬT
 chạy với MOCK SERVER sinh từ hợp đồng                                            và kiểm tra phản hồi khớp
        ↓ xanh                                                                              ↓ xanh
   consumer đúng với hợp đồng                                                      provider đúng với hợp đồng
        └───────────── cả hai xanh ⇒ chúng giao tiếp được với nhau ──────────────────────┘
`, { lang: 'text' }),
        ul([
          '<strong>Consumer-driven:</strong> <em>người dùng</em> API mô tả điều họ <strong>thực sự cần</strong>; provider phải đảm bảo không phá vỡ điều đó. Tránh việc provider vô tình xoá một trường mà ai đó đang dùng.',
          '<strong>Provider-driven:</strong> provider công bố hợp đồng; consumer kiểm tra mình tuân theo.',
          'Hợp đồng chỉ kiểm tra <strong>hình dạng giao diện</strong> (đường dẫn, method, trường, kiểu, status), không kiểm tra logic nghiệp vụ của provider. Viết <em>một vài</em> hợp đồng tiêu biểu (thành công, không tìm thấy), không phải hàng trăm.',
          'Hợp đồng nên phản ánh <strong>nhu cầu thật</strong> của consumer: chỉ ràng buộc các trường consumer dùng, để provider vẫn được thêm trường mới (tương thích ngược, bài 35).',
        ]),
        table(['', 'Pact', 'Spring Cloud Contract'], [
          ['Hướng chính', 'Consumer-driven: consumer sinh hợp đồng từ test', 'Provider-driven và consumer-driven: hợp đồng viết bằng Groovy/YAML ở phía provider'],
          ['Ngôn ngữ', 'Nhiều ngôn ngữ (JVM, JS, Go, .NET…): tốt cho hệ thống đa ngôn ngữ', 'Hệ sinh thái Spring/JVM'],
          ['Chia sẻ hợp đồng', 'File pact hoặc <strong>Pact Broker</strong> (kèm "can I deploy?")', 'Stub jar (Maven) chứa stub WireMock sinh từ hợp đồng'],
          ['Hợp với', 'Nhiều đội/nhiều ngôn ngữ độc lập', 'Đội Spring muốn tích hợp sâu với Maven/Gradle'],
        ]),
        note('Hãy <strong>kiểm tra tương thích với Spring Boot 4</strong> của bản Pact JVM và Spring Cloud Contract bạn định dùng (trang tài liệu tôi đọc không nêu rõ Boot 4/Spring Cloud 2025.x): xem trang phát hành của Spring Cloud và ghi chú phát hành của Pact. Phần dưới dùng Pact JUnit 5 vì nó chỉ phụ thuộc JUnit và HTTP, ít gắn với phiên bản Spring.'),

        h('3. Pact: phía consumer (Library API)'),
        code(J`
<dependency>
  <groupId>au.com.dius.pact.consumer</groupId>
  <artifactId>junit5</artifactId>                         <!-- phiên bản: tra Maven Central -->
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        code(J`
@PactConsumerTest
@PactTestFor(providerName = "isbn-service")                       // provider mà hợp đồng này nhắm tới
class IsbnLookupPactTest {

    @Pact(provider = "isbn-service", consumer = "library-api")
    V4Pact findExistingBook(PactDslWithProvider builder) {
        return builder
                .given("sách 9780132350884 tồn tại")                 // "trạng thái" provider phải chuẩn bị khi verify
                .uponReceiving("tra cứu một ISBN hợp lệ")
                    .path("/books/9780132350884").method("GET")
                .willRespondWith()
                    .status(200)
                    .headers(Map.of("Content-Type", "application/json"))
                    .body(newJsonBody(b -> {
                        b.stringType("isbn13", "9780132350884");        // consumer chỉ ràng buộc các trường nó DÙNG
                        b.stringType("bookTitle", "Clean Code");
                    }).build())
                .toPact(V4Pact.class);
    }

    @Test
    void parsesBookMetadata(MockServer mockServer) {                  // mock server sinh từ hợp đồng, cổng ngẫu nhiên
        var lookup = new IsbnLookup(RestClient.builder().baseUrl(mockServer.getUrl()));

        var metadata = lookup.find("9780132350884");

        assertThat(metadata).hasValueSatisfying(m -> assertThat(m.title()).isEqualTo("Clean Code"));
    }
}
`, { title: 'IsbnLookupPactTest.java' }),
        ul([
          'Chạy test này ghi một <strong>file pact</strong> (JSON) vào <code>target/pacts</code> (Maven; Gradle là <code>build/pacts</code>): đó là hợp đồng.',
          '<code>stringType(…)</code> chỉ yêu cầu "là chuỗi" (giá trị mẫu chỉ để mock server trả về), không buộc provider trả đúng giá trị đó: tránh hợp đồng giòn.',
          'Dùng <code>given("…")</code> để mô tả <em>trạng thái</em> provider phải có (sách tồn tại): provider cài đặt trạng thái ở bước verify.',
          'Test này kiểm chứng <strong>code client của bạn</strong> (<code>IsbnLookup</code>) phân tích đúng phản hồi theo hợp đồng.',
        ]),
        h3('Phía provider (isbn-service)'),
        code(J`
<dependency>
  <groupId>au.com.dius.pact.provider</groupId>
  <artifactId>junit5</artifactId>
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        code(J`
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)      // khởi động provider THẬT
@Provider("isbn-service")
@PactFolder("pacts")                                                              // nơi chứa file pact (hoặc @PactBroker)
class IsbnServiceContractTest {

    @LocalServerPort int port;
    @Autowired BookRepository books;

    @BeforeEach
    void before(PactVerificationContext context) {
        context.setTarget(new HttpTestTarget("localhost", port));                // trỏ vào provider đang chạy
    }

    @State("sách 9780132350884 tồn tại")                                          // chuẩn bị trạng thái đúng như hợp đồng yêu cầu
    void bookExists() {
        books.save(new Book("9780132350884", "Clean Code", List.of("Robert C. Martin"), 464));
    }

    @TestTemplate
    @ExtendWith(PactVerificationInvocationContextProvider.class)
    void verifyPact(PactVerificationContext context) {
        context.verifyInteraction();                                              // replay từng tương tác của hợp đồng
    }
}
`, { title: 'IsbnServiceContractTest.java (provider)' }),
        ul([
          'Provider <strong>phát lại</strong> từng yêu cầu trong file pact vào dịch vụ thật và so khớp phản hồi. Nếu provider đổi <code>bookTitle</code> thành <code>title</code>, test provider <strong>đỏ ngay</strong>, trước khi triển khai.',
          'Pact Maven: dùng Surefire đủ mới và <code>pact.rootDir</code> qua <code>systemPropertyVariables</code> (vì Maven chạy test trong JVM riêng); chia sẻ file pact giữa hai repo bằng <strong>Pact Broker</strong> (hoặc kho artifact), đặt phiên bản consumer/provider và nhãn nhánh.',
          '<strong>"Can I deploy?"</strong> (Pact Broker): trước khi triển khai, hỏi broker xem phiên bản này đã được xác minh với mọi đối tác ở môi trường đích chưa.',
          'Với <strong>tin nhắn Kafka/RabbitMQ</strong> cũng có hợp đồng (Pact message pacts, Spring Cloud Contract messaging): hình dạng của <code>LoanEvent</code> là một hợp đồng giữa Library API và notification-service.',
        ]),
        h3('Spring Cloud Contract (tham khảo)'),
        code(J`
# Provider: hợp đồng ở src/test/resources/contracts/shouldReturnBook.yml  (hoặc Groovy DSL)
request:
  method: GET
  url: /books/9780132350884
response:
  status: 200
  headers:
    Content-Type: application/json
  body:
    isbn13: "9780132350884"
    bookTitle: "Clean Code"
`, { lang: 'yaml' }),
        ul([
          'Plugin <code>spring-cloud-contract-maven-plugin</code> (kèm <code>baseClassForTests</code>) <strong>sinh test cho provider</strong> từ hợp đồng; test đỏ cho đến khi provider thoả hợp đồng.',
          'Khi xanh, plugin cài <strong>stub jar</strong> (stub WireMock). Consumer dùng <code>@AutoConfigureStubRunner(ids = "com.example:isbn-service:+:stubs:6565", stubsMode = LOCAL)</code> để chạy stub làm server giả đã được provider xác minh.',
          'Phiên bản plugin trong ví dụ cũ có thể lỗi thời: dùng đúng phiên bản được quản lý bởi release train Spring Cloud tương thích với Boot của bạn.',
        ]),

        h('4. Chiến lược kiểm thử tích hợp cho Library'),
        table(['Mối quan hệ', 'Kiểm thử chính', 'Bổ sung'], [
          ['Library API ↔ PostgreSQL', '<code>@DataJpaTest</code> + Testcontainers (bài 46)', 'Test migration; test ràng buộc; chốt chặn N+1'],
          ['Library API ↔ Redis', 'Testcontainers Redis, test hành vi cache', '—'],
          ['Library API ↔ isbn-service (HTTP)', '<strong>Contract test (Pact)</strong> + WireMock cho lỗi/timeout/retry (bài 51–52)', 'Một vài smoke test với dịch vụ thật ở môi trường tích hợp'],
          ['Library API ↔ Kafka ↔ notification-service', '<strong>Contract cho <code>LoanEvent</code></strong> + Testcontainers Kafka + Awaitility (bài 55)', 'Test consumer idempotent và DLT'],
          ['Library API ↔ Keycloak', 'Test với <code>JwtDecoder</code> giả (bài 59); vài test thật qua Testcontainers Keycloak', 'Kiểm thử cấu hình realm import'],
          ['Toàn hệ thống', 'Rất ít <strong>smoke test</strong> end-to-end (docker compose) cho các luồng quan trọng nhất', 'Chạy sau triển khai ở môi trường staging'],
        ]),
        ul([
          '<strong>Đúng vai từng loại test:</strong> contract test = <em>giao diện đúng</em>; WireMock = <em>hành vi khi lỗi</em>; Testcontainers = <em>hạ tầng thật</em>; end-to-end = <em>mọi thứ nối với nhau chạy được</em>. Không cái nào thay thế cái nào.',
          '<strong>Giữ test e2e rất ít</strong> và tập trung vào hành trình giá trị nhất (đăng nhập → mượn → trả); mỗi test e2e là chi phí bảo trì lớn.',
          '<strong>Môi trường tích hợp/staging</strong> luôn cần, nhưng là nơi phát hiện lỗi <em>cấu hình/triển khai</em>, không phải nơi tìm lỗi logic: lỗi logic phải bị bắt sớm hơn nhiều.',
          '<strong>Dữ liệu và thời gian:</strong> mỗi test tự chứa dữ liệu, <code>Clock</code> cố định; không phụ thuộc thứ tự chạy hay dữ liệu dùng chung.',
          '<strong>CI:</strong> chạy unit/slice ở mọi commit; integration/contract ở mỗi PR; e2e ở nhánh chính hoặc sau triển khai (bài 66). Báo cáo thời gian từng nhóm để biết khi nào bộ test chậm dần.',
        ]),
        tip('Cách biết bạn đang thiếu contract test: <strong>mỗi lần đội khác đổi API bạn mới biết sau khi production hỏng</strong>, hoặc bạn không dám đổi API vì không biết ai đang dùng trường nào. Hợp đồng biến "hy vọng không ai dùng" thành "biết chắc ai dùng gì".'),
      ],
      summary: [
        'Mock tự viết có thể lệch thật; end-to-end chậm và mong manh; contract testing kiểm tra giao diện giữa các dịch vụ một cách độc lập và nhanh.',
        'Consumer-driven: consumer mô tả điều nó thật sự dùng; provider replay hợp đồng vào dịch vụ thật để xác minh.',
        'Pact JUnit 5: <code>@Pact</code> + <code>@PactTestFor</code> (consumer); <code>@Provider</code> + <code>@State</code> + <code>PactVerificationContext</code> (provider); Pact Broker và "can I deploy?".',
        'Spring Cloud Contract: hợp đồng YAML/Groovy sinh test cho provider và stub cho consumer; kiểm tra tương thích Boot 4 trước khi dùng.',
        'Chiến lược: mỗi loại test đúng việc của nó; ít e2e; staging bắt lỗi cấu hình/triển khai.',
      ],
      exercises: [
        { title: 'Pact cho IsbnLookup', desc: 'Viết <code>IsbnLookupPactTest</code> với hai tương tác: sách tồn tại (200) và không tồn tại (404). Chạy và đọc file pact sinh ra trong <code>target/pacts</code>.', hint: 'Dùng <code>given("…")</code> riêng cho từng trạng thái.' },
        { title: 'Provider verification', desc: 'Trong isbn-service giả, viết <code>IsbnServiceContractTest</code> đọc file pact (copy sang <code>pacts/</code>), cài <code>@State</code> và xác minh. Sau đó cố tình đổi <code>bookTitle</code> thành <code>title</code> trong provider và quan sát test đỏ.', hint: 'Đây chính là lợi ích: lỗi được bắt ở build của provider, trước khi triển khai.' },
        { title: 'Hợp đồng cho LoanEvent', desc: 'Viết hợp đồng (Pact message hoặc một test JSON schema chung dùng <code>JacksonTester</code> ở cả hai phía) quy định hình dạng <code>LoanEvent</code> giữa Library API và notification-service. Chứng minh thêm trường mới không làm vỡ, đổi tên trường làm vỡ.', hint: 'Quy tắc tương thích ngược ở bài 35 áp dụng cho cả tin nhắn.' },
        { title: 'Thiết kế chiến lược test', desc: 'Lập bảng "mối quan hệ × loại test" cho hệ thống của bạn (như mục 4), ghi rõ mỗi ô: test nào, chạy ở đâu (máy dev/PR/nhánh chính/staging), mất bao lâu. Chỉ ra điểm yếu và kế hoạch lấp.', hint: 'Tính tổng thời gian CI của mỗi nhóm; mục tiêu: phản hồi PR dưới 10 phút.' },
      ],
      quiz: [
        { q: 'Lợi ích chính của contract testing so với mock tự viết?', options: ['Chạy chậm hơn nhưng chính xác', 'Phát hiện khi provider đổi giao diện làm vỡ consumer, mà không cần chạy cả hệ thống', 'Bỏ được unit test', 'Thay thế monitoring'], answer: 1, explain: 'Hợp đồng được cả hai bên cùng kiểm tra độc lập nên mock không còn lệch thật.' },
        { q: 'Trong consumer-driven contract, ai quyết định nội dung hợp đồng?', options: ['Provider hoàn toàn', 'Consumer: mô tả điều nó thực sự dùng', 'Pact Broker', 'Người quản trị mạng'], answer: 1, explain: 'Provider biết chính xác không được phá vỡ phần nào.' },
        { q: 'Vì sao nên dùng <code>stringType</code> thay vì giá trị cố định trong hợp đồng Pact?', options: ['Vì nhanh hơn', 'Chỉ ràng buộc kiểu/hình dạng, không buộc provider trả đúng một giá trị: hợp đồng ít giòn hơn', 'Vì bắt buộc', 'Để mã hoá dữ liệu'], answer: 1, explain: 'Hợp đồng nên mô tả hình dạng cần thiết, không phải dữ liệu mẫu.' },
        { q: 'Contract test có thay thế được test end-to-end không?', options: ['Có, hoàn toàn', 'Không: nó kiểm tra giao diện, không kiểm tra nghiệp vụ xuyên hệ thống; vẫn cần một ít smoke test e2e', 'Chỉ khi dùng Kafka', 'Chỉ khi dùng REST'], answer: 1, explain: 'Mỗi loại test có việc riêng; chúng bổ sung cho nhau.' },
      ],
    },

  });
})();
