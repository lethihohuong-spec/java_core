(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 70 ───────────────────────── */
    70: {
      time: '150 phút', level: 'Chuyên gia',
      goals: [
        'Nhận ra vấn đề của kiến trúc phân tầng "mặc định" khi hệ thống lớn dần',
        'Hiểu Hexagonal (Ports and Adapters) và Clean Architecture: quy tắc phụ thuộc, port, adapter',
        'Tổ chức một module Spring Boot theo hexagonal: domain, use case (port vào), port ra, adapter',
        'Kiểm thử use case không cần Spring/DB, và bảo vệ kiến trúc bằng ArchUnit',
        'Biết khi nào KHÔNG nên dùng: chi phí ánh xạ và mức độ "thuần khiết" hợp lý',
      ],
      blocks: [
        h('1. Kiến trúc phân tầng và điểm yếu của nó'),
        p('Phần lớn ứng dụng Spring bắt đầu như sau: <code>controller → service → repository</code>. Đó là <strong>kiến trúc phân tầng (layered)</strong>: mỗi tầng chỉ gọi tầng bên dưới. Nó đơn giản và đủ tốt cho rất nhiều ứng dụng CRUD. Vấn đề xuất hiện khi hệ thống lớn dần:'),
        ul([
          '<strong>Phụ thuộc chảy về phía cơ sở dữ liệu.</strong> Tầng nghiệp vụ (<code>service</code>) phụ thuộc tầng dữ liệu (<code>repository</code>, thường là các <code>@Entity</code> JPA). Nghiệp vụ bị buộc chặt vào cách lưu trữ: đổi cách lưu là sửa nghiệp vụ.',
          '<strong>Logic rò rỉ.</strong> Entity chỉ có getter/setter, mọi quy tắc nằm trong lớp <code>service</code> khổng lồ (mô hình "anemic", bài 71). Controller tự ý gọi thẳng repository "cho nhanh".',
          '<strong>Khó kiểm thử nghiệp vụ.</strong> Muốn test một quy tắc mượn sách phải dựng Spring context, DB, hoặc mock dày đặc.',
          '<strong>Công nghệ lọt vào lõi.</strong> <code>HttpServletRequest</code>, <code>@Entity</code>, annotation của Jackson xuất hiện trong code nghiệp vụ.',
        ]),
        note('Kiến trúc phân tầng <em>không sai</em>. Với ứng dụng CRUD đơn giản nó là lựa chọn hợp lý nhất (ít file, ít ánh xạ). Bài này nói về lúc quy tắc nghiệp vụ đủ phức tạp để đáng được bảo vệ khỏi công nghệ.'),

        h('2. Hexagonal: Ports and Adapters'),
        p('Alistair Cockburn đề xuất mẫu này (bài viết gốc 2005). Ý tưởng cốt lõi theo bài gốc: ứng dụng nên được <em>điều khiển như nhau</em> bởi người dùng, chương trình khác, kiểm thử tự động hay script batch, và được phát triển/kiểm thử <em>cô lập</em> khỏi thiết bị và cơ sở dữ liệu thật. Sự bất đối xứng quan trọng là <strong>trong và ngoài</strong>, không phải trên-dưới: mã thuộc phần "trong" không được rò rỉ ra phần "ngoài". Hình lục giác chỉ là cách vẽ cho đủ chỗ; con số sáu không có ý nghĩa gì.'),
        table(['Khái niệm', 'Nghĩa (theo Cockburn)', 'Trong Library'], [
          ['<strong>Port</strong>', 'Một "cuộc hội thoại có mục đích", đặc tả như một API; đặt tên theo <em>mục đích</em>, không theo công nghệ', 'Interface <code>BorrowBookUseCase</code>; interface <code>LoanRepository</code>'],
          ['<strong>Adapter</strong>', 'Chuyển đổi giữa API của port và tín hiệu của một công nghệ cụ thể', '<code>LoanController</code> (HTTP), <code>JpaLoanRepository</code> (SQL), <code>InMemoryLoanRepository</code> (test)'],
          ['<strong>Primary / driving</strong> (phía chủ động)', 'Bên <em>điều khiển</em> ứng dụng, đưa nó ra khỏi trạng thái nghỉ', 'Controller REST, listener Kafka, test, CLI'],
          ['<strong>Secondary / driven</strong> (phía bị động)', 'Bên được ứng dụng <em>gọi</em> để lấy câu trả lời hoặc được thông báo', 'Cơ sở dữ liệu, isbn-service, gửi email'],
        ]),
        ul([
          'Một port thường có <strong>nhiều adapter</strong> (GUI, harness test, batch, HTTP, SQL, file, DB giả trong bộ nhớ). Cockburn nói đây là một cách dùng cụ thể của mẫu Adapter (GoF).',
          'Số lượng port là "chuyện sở thích": ông ưa 2–4 port, nhiều nhất từng thấy là 4. <strong>Đừng tạo một port cho mỗi bảng.</strong>',
          'Cockburn nhắc tới Dependency Inversion và Dependency Injection (kể cả Spring) làm cơ chế để hoán đổi adapter phía bị động.',
          'Ông cũng cảnh báo: thêm một tầng rồi "hứa không rò rỉ logic" <em>không hiệu quả</em> vì không có gì phát hiện vi phạm; <strong>kiểm thử tự động ở mức API của ứng dụng</strong> mới phát hiện được rò rỉ. (Đó là lý do mục 6 dùng test và ArchUnit.)',
        ]),

        h('3. Clean Architecture: quy tắc phụ thuộc'),
        p('Robert C. Martin gộp Hexagonal, Onion, Screaming… vào cùng một họ: tách mối quan tâm bằng các lớp, ít nhất một lớp cho quy tắc nghiệp vụ và một lớp cho giao diện. Cốt lõi là <strong>Dependency Rule</strong>:'),
        code(J`
   ┌──────────────────────────────────────────────────────────┐
   │ Frameworks & Drivers   (Spring MVC, JPA, Kafka, DB, web) │  ← cơ chế (mechanisms)
   │  ┌────────────────────────────────────────────────────┐  │
   │  │ Interface Adapters  (controller, presenter,        │  │
   │  │                      gateway/repository impl)      │  │
   │  │  ┌──────────────────────────────────────────────┐  │  │
   │  │  │ Use Cases   (quy tắc của ỨNG DỤNG)           │  │  │
   │  │  │  ┌────────────────────────────────────────┐  │  │  │
   │  │  │  │ Entities (quy tắc của DOANH NGHIỆP)    │  │  │  │  ← chính sách (policy)
   │  │  │  └────────────────────────────────────────┘  │  │  │
   │  │  └──────────────────────────────────────────────┘  │  │
   │  └────────────────────────────────────────────────────┘  │
   └──────────────────────────────────────────────────────────┘
   Phụ thuộc mã nguồn CHỈ được trỏ vào trong.
`, { lang: 'text', title: 'Các vòng tròn của Clean Architecture (sơ đồ minh hoạ)' }),
        ul([
          '<strong>Phụ thuộc mã nguồn chỉ trỏ vào trong.</strong> Vòng trong không được biết gì về vòng ngoài: kể cả tên hàm, lớp, biến. Định dạng dữ liệu do framework ngoài sinh ra không được dùng ở vòng trong.',
          '<strong>Vòng ngoài là cơ chế, vòng trong là chính sách.</strong> Martin: web là một chi tiết, cơ sở dữ liệu là một chi tiết.',
          '<strong>Bốn vòng chỉ là sơ đồ minh hoạ</strong>; có thể nhiều hơn. Chỉ có Dependency Rule là bắt buộc.',
          '<strong>Qua ranh giới:</strong> luồng điều khiển có thể đi ra ngoài (use case → presenter) nhưng phụ thuộc mã vẫn trỏ vào trong, nhờ <strong>đảo ngược phụ thuộc</strong>: use case gọi một interface nằm ở vòng trong, adapter ngoài hiện thực nó.',
          '<strong>Dữ liệu qua ranh giới phải đơn giản</strong> (DTO, tham số hàm). Đừng chuyền Entity hay dòng DB qua ranh giới "cho tiện".',
        ]),
        note('Hexagonal và Clean cùng ý tưởng: <strong>lõi nghiệp vụ không phụ thuộc công nghệ; công nghệ phụ thuộc lõi</strong>. Khác biệt chủ yếu là cách vẽ và từ vựng (port/adapter vs. entity/use case/gateway). Trong thực tế Spring, người ta thường dùng từ vựng hexagonal (<code>port.in</code>, <code>port.out</code>, <code>adapter</code>) với cấu trúc Clean (domain → application → adapter).'),

        h('4. Áp dụng cho module mượn sách (lending)'),
        code(J`
com.acme.library.lending
├── domain                         ← KHÔNG import Spring, JPA, Jackson
│   ├── Loan.java                  (aggregate root)
│   ├── LoanId.java, MemberId.java, Isbn.java      (value object, dùng record)
│   └── LoanPolicy.java            (quy tắc: tối đa 5 sách, hạn 14 ngày…)
├── application
│   ├── BorrowBookUseCase.java     ← PORT VÀO (primary / driving)
│   ├── BorrowBookService.java     (hiện thực use case, điều phối domain)
│   └── port.out
│       ├── LoanRepository.java    ← PORT RA (secondary / driven)
│       ├── CopyAvailability.java  ← PORT RA: hỏi catalog còn bản sao không
│       └── MemberDirectory.java   ← PORT RA: hỏi members
└── adapter
    ├── in.web      LoanController.java, BorrowRequest.java, LoanResponse.java
    └── out.persistence  LoanJpaEntity.java, SpringDataLoanRepository.java, LoanRepositoryAdapter.java
`, { lang: 'text', title: 'Cấu trúc gói' }),
        code(J`
// application/BorrowBookUseCase.java — PORT VÀO: đặt tên theo MỤC ĐÍCH nghiệp vụ
public interface BorrowBookUseCase {

    Result borrow(Command command);

    record Command(MemberId memberId, Isbn isbn) {}

    // Kết quả nghiệp vụ dạng sealed: caller buộc phải xử lý mọi trường hợp (bài 9–10)
    sealed interface Result {
        record Borrowed(LoanId loanId, LocalDate dueDate) implements Result {}
        record Rejected(Reason reason) implements Result {}
    }

    enum Reason { MEMBER_SUSPENDED, LOAN_LIMIT_REACHED, NO_COPY_AVAILABLE }
}
`),
        code(J`
// application/port/out — PORT RA: thuộc về lõi, mô tả cái lõi CẦN, không nói công nghệ nào
public interface LoanRepository {
    Loan save(Loan loan);
    List<Loan> findActiveByMember(MemberId memberId);
}

public interface CopyAvailability {
    boolean reserveOne(Isbn isbn);          // trả về false nếu hết bản sao
}

public interface MemberDirectory {
    MemberStatus statusOf(MemberId memberId);
}
`),
        code(J`
// application/BorrowBookService.java
@Service                                   // dùng annotation Spring ở đây là chấp nhận được (xem mục 5)
@Transactional
class BorrowBookService implements BorrowBookUseCase {

    private final LoanRepository loans;
    private final CopyAvailability copies;
    private final MemberDirectory members;
    private final LoanPolicy policy;
    private final Clock clock;

    BorrowBookService(LoanRepository loans, CopyAvailability copies, MemberDirectory members,
                      LoanPolicy policy, Clock clock) {
        this.loans = loans; this.copies = copies; this.members = members;
        this.policy = policy; this.clock = clock;
    }

    @Override
    public Result borrow(Command cmd) {
        if (members.statusOf(cmd.memberId()) != MemberStatus.ACTIVE) {
            return new Result.Rejected(Reason.MEMBER_SUSPENDED);
        }
        if (policy.limitReached(loans.findActiveByMember(cmd.memberId()))) {
            return new Result.Rejected(Reason.LOAN_LIMIT_REACHED);
        }
        if (!copies.reserveOne(cmd.isbn())) {
            return new Result.Rejected(Reason.NO_COPY_AVAILABLE);
        }
        Loan loan = Loan.start(cmd.memberId(), cmd.isbn(), LocalDate.now(clock), policy.loanPeriod());
        loans.save(loan);
        return new Result.Borrowed(loan.id(), loan.dueDate());
    }
}
`),
        code(J`
// adapter/in/web/LoanController.java — ADAPTER chủ động: dịch HTTP ⇄ use case
@RestController
@RequestMapping("/api/loans")
class LoanController {

    private final BorrowBookUseCase borrowBook;

    LoanController(BorrowBookUseCase borrowBook) { this.borrowBook = borrowBook; }

    @PostMapping
    ResponseEntity<?> borrow(@Valid @RequestBody BorrowRequest request) {
        var result = borrowBook.borrow(new BorrowBookUseCase.Command(
                new MemberId(request.memberId()), new Isbn(request.isbn())));

        return switch (result) {                                   // switch trên sealed: kiểm tra đủ trường hợp lúc biên dịch
            case BorrowBookUseCase.Result.Borrowed b ->
                    ResponseEntity.status(HttpStatus.CREATED).body(new LoanResponse(b.loanId().value(), b.dueDate()));
            case BorrowBookUseCase.Result.Rejected r ->
                    ResponseEntity.status(HttpStatus.CONFLICT)
                            .body(ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, r.reason().name()));  // bài 34
        };
    }
}
`),
        code(J`
// adapter/out/persistence — ADAPTER bị động: lõi nói "LoanRepository", ở đây dịch sang JPA
@Repository
class LoanRepositoryAdapter implements LoanRepository {

    private final SpringDataLoanRepository jpa;

    LoanRepositoryAdapter(SpringDataLoanRepository jpa) { this.jpa = jpa; }

    @Override public Loan save(Loan loan) {
        return toDomain(jpa.save(toEntity(loan)));           // ÁNH XẠ domain ⇄ entity JPA
    }
    @Override public List<Loan> findActiveByMember(MemberId id) {
        return jpa.findByMemberIdAndReturnedAtIsNull(id.value()).stream().map(this::toDomain).toList();
    }
    // toEntity / toDomain: tách khỏi domain để domain không biết @Entity
}
`),

        h('5. Kiểm thử: lợi ích lớn nhất'),
        p('Vì use case chỉ phụ thuộc interface, có thể thay adapter thật bằng <strong>bản giả trong bộ nhớ</strong> và kiểm thử quy tắc nghiệp vụ trong vài mili-giây, không Spring, không Docker:'),
        code(J`
class BorrowBookServiceTest {

    InMemoryLoanRepository loans = new InMemoryLoanRepository();
    FakeCopyAvailability copies = new FakeCopyAvailability();
    FakeMemberDirectory members = new FakeMemberDirectory();
    Clock clock = Clock.fixed(Instant.parse("2026-03-01T00:00:00Z"), ZoneOffset.UTC);
    BorrowBookService service = new BorrowBookService(loans, copies, members, new LoanPolicy(5, Period.ofDays(14)), clock);

    @Test
    void rejectsWhenLoanLimitReached() {
        members.activate(MEMBER);
        copies.stock(ISBN, 10);
        for (int i = 0; i < 5; i++) loans.save(Loan.start(MEMBER, new Isbn("978000000000" + i), LocalDate.now(clock), Period.ofDays(14)));

        var result = service.borrow(new BorrowBookUseCase.Command(MEMBER, ISBN));

        assertThat(result).isEqualTo(new BorrowBookUseCase.Result.Rejected(BorrowBookUseCase.Reason.LOAN_LIMIT_REACHED));
    }
}
`),
        ul([
          '<strong>Kiểm thử adapter riêng:</strong> <code>LoanRepositoryAdapter</code> với PostgreSQL thật qua Testcontainers (bài 46, 60); <code>LoanController</code> với <code>@WebMvcTest</code> + use case giả (bài 59). Mỗi lớp test đúng việc của nó.',
          '<strong>Fake tốt hơn mock cho port ra:</strong> một <code>InMemoryLoanRepository</code> thật sự lưu và truy vấn, nên test đọc như mô tả nghiệp vụ, không dính cách gọi (<code>verify(...)</code>) và không vỡ khi refactor.',
          'Lưu ý <code>Clock</code> được tiêm vào để kiểm soát thời gian (bài 22).',
        ]),

        h('6. Bảo vệ ranh giới bằng ArchUnit'),
        p('Đúng như Cockburn cảnh báo, "hứa" giữ kiến trúc thì sớm muộn bị phá. <strong>ArchUnit</strong> cho phép viết quy tắc kiến trúc thành test chạy trong CI. Phiên bản hiện tại tôi thấy là <strong>1.5.1</strong>; artifact <code>archunit-junit5</code> (và theo hướng dẫn 1.5.1 có artifact riêng cho JUnit 6; chọn đúng artifact theo JUnit trong dự án).'),
        code(J`
<dependency>
  <groupId>com.tngtech.archunit</groupId>
  <artifactId>archunit-junit5</artifactId>
  <version>1.5.1</version>
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        code(J`
@AnalyzeClasses(packages = "com.acme.library.lending")
class LendingArchitectureTest {

    // Mẫu từ hướng dẫn ArchUnit: kiểm tra tầng
    @ArchTest
    static final ArchRule layers = layeredArchitecture()
            .consideringAllDependencies()
            .layer("Adapter").definedBy("..adapter..")
            .layer("Application").definedBy("..application..")
            .layer("Domain").definedBy("..domain..")
            .whereLayer("Adapter").mayNotBeAccessedByAnyLayer()
            .whereLayer("Application").mayOnlyBeAccessedByLayers("Adapter")
            .whereLayer("Domain").mayOnlyBeAccessedByLayers("Application", "Adapter");

    // Domain phải "sạch": không biết Spring, JPA, adapter
    @ArchTest
    static final ArchRule domainIsPure = noClasses().that().resideInAPackage("..domain..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "org.springframework..", "jakarta.persistence..", "com.fasterxml..", "tools.jackson..", "..adapter..");
}
`),
        note('Trong báo cáo tôi đọc, phần <code>layeredArchitecture().consideringAllDependencies()</code> và <code>@AnalyzeClasses</code> là nguyên văn từ hướng dẫn ArchUnit. Quy tắc <code>noClasses()…dependOnClassesThat()</code>, các <code>import static</code> (<code>Architectures</code>, <code>ArchRuleDefinition</code>) và API <code>onionArchitecture()</code> tôi viết theo hiểu biết chung, vì trang hướng dẫn bị cắt cụt ở phần đó. Hãy đối chiếu mục "Architectures" của hướng dẫn ArchUnit khi cài đặt, và nhớ tên gói Jackson 3 là <code>tools.jackson</code> (bài 34).'),

        h('7. Chi phí và sự tỉnh táo'),
        table(['Chi phí', 'Hệ quả', 'Giảm thiểu'], [
          ['<strong>Ánh xạ</strong> domain ⇄ entity ⇄ DTO', 'Nhiều lớp và boilerplate; dễ chán', 'Dùng record; chỉ tách entity JPA khi domain đủ phức tạp; MapStruct hoặc ánh xạ tay đơn giản'],
          ['<strong>Nhiều file/interface hơn</strong>', 'Khó lần theo với người mới', 'Đặt tên theo nghiệp vụ; sơ đồ cấu trúc gói trong README'],
          ['<strong>"Port cho mọi thứ"</strong>', 'Over-engineering: interface chỉ có một hiện thực và không bao giờ đổi', 'Chỉ làm port ở nơi có <em>lý do</em>: ranh giới công nghệ, cần test, có thể đổi'],
          ['<strong>Thuần khiết quá mức</strong>', 'Cấm mọi annotation Spring ở lõi, tốn công vô ích', 'Quy ước nhóm: <code>domain</code> sạch tuyệt đối; <code>application</code> cho phép <code>@Service</code>/<code>@Transactional</code>'],
        ]),
        warn('<strong>Đừng áp hexagonal cho mọi thứ.</strong> Một dịch vụ CRUD mỏng (nhận JSON, lưu DB, trả JSON) mà bọc trong domain/application/adapter chỉ thêm ma sát. Dùng khi: quy tắc nghiệp vụ phức tạp, đổi công nghệ ngoài là rủi ro thật, hoặc cần test nghiệp vụ nhanh. Có thể áp dụng <em>chỉ cho các module phức tạp</em> (lending) và để module đơn giản (catalog đọc-ghi cơ bản) ở dạng phân tầng: kiến trúc không cần đồng nhất toàn hệ thống.'),
      ],
      summary: [
        'Phân tầng là mặc định hợp lý, nhưng khi nghiệp vụ phức tạp, phụ thuộc chảy về DB, logic rò rỉ, và nghiệp vụ khó test.',
        'Hexagonal: port (API theo mục đích) + adapter (chuyển đổi cho công nghệ cụ thể); phân biệt primary (chủ động) và secondary (bị động). Clean: Dependency Rule, phụ thuộc chỉ trỏ vào trong.',
        'Cấu trúc gói <code>domain</code> / <code>application</code> (port vào, port ra, service) / <code>adapter</code>; use case trả kết quả sealed; adapter ánh xạ qua ranh giới.',
        'Lợi ích lớn nhất: test nghiệp vụ bằng fake trong bộ nhớ, nhanh và không dính cách triển khai; bảo vệ kiến trúc bằng ArchUnit.',
        'Có chi phí (ánh xạ, số file): chỉ dùng cho phần phức tạp; đừng tạo port cho mọi thứ.',
      ],
      exercises: [
        { title: 'Refactor sang hexagonal', desc: 'Lấy chức năng mượn sách của Library hiện tại (controller → service → repository) và chuyển module lending sang cấu trúc <code>domain</code> / <code>application</code> / <code>adapter</code>. Giữ nguyên hành vi: bộ test tích hợp cũ phải vẫn xanh.', hint: 'Đi từng bước: tạo port ra trước, đặt adapter JPA sau nó, cuối cùng di chuyển logic vào domain.' },
        { title: 'Test với fake', desc: 'Viết <code>InMemoryLoanRepository</code>, <code>FakeCopyAvailability</code>, <code>FakeMemberDirectory</code> và ít nhất 5 test cho <code>BorrowBookService</code> chạy dưới 100 ms tổng cộng, không khởi động Spring.', hint: 'Đo thời gian với JUnit; so với một <code>@SpringBootTest</code> cho cùng kịch bản.' },
        { title: 'Quy tắc ArchUnit', desc: 'Thêm test ArchUnit: domain không phụ thuộc Spring/JPA/adapter; adapter không truy cập lẫn nhau; không có chu trình giữa các gói. Cố tình phá một quy tắc để thấy test đỏ.', hint: '<code>slices().matching("com.acme.library.(*)..").should().beFreeOfCycles()</code> là mẫu cho chu trình.' },
        { title: 'Thêm adapter thứ hai', desc: 'Thêm một adapter chủ động thứ hai cho cùng use case: lệnh CLI hoặc listener Kafka nhận yêu cầu mượn sách. Chứng minh <em>use case không phải sửa</em>.', hint: 'Nếu bạn phải sửa use case, ranh giới đang rò rỉ.' },
        { title: 'Có đáng không?', desc: 'Chọn module catalog (CRUD đơn giản) và ước lượng: nếu áp hexagonal, thêm bao nhiêu file/lớp ánh xạ, lợi ích test nào thu được? Viết quyết định (ADR ngắn) và lý do.', hint: 'ADR = Architecture Decision Record: bối cảnh, quyết định, hệ quả.' },
      ],
      quiz: [
        { q: 'Theo Dependency Rule của Clean Architecture, hướng phụ thuộc mã nguồn là?', options: ['Từ lõi ra ngoài (domain biết controller)', 'Chỉ trỏ vào trong: vòng ngoài biết vòng trong, vòng trong không biết vòng ngoài', 'Tuỳ framework', 'Hai chiều'], answer: 1, explain: 'Vòng trong là chính sách, không được biết cơ chế ở vòng ngoài (kể cả tên lớp/hàm).' },
        { q: 'Port ra (secondary/driven port) như <code>LoanRepository</code> nên nằm ở đâu?', options: ['Trong gói adapter vì dùng JPA', 'Thuộc lõi (application), adapter ngoài hiện thực nó; nhờ đó phụ thuộc trỏ vào trong', 'Trong gói web', 'Trong test'], answer: 1, explain: 'Đảo ngược phụ thuộc: lõi định nghĩa cái nó cần, hạ tầng đáp ứng.' },
        { q: 'Vì sao nên ưu tiên fake trong bộ nhớ hơn mock cho port ra khi test use case?', options: ['Fake nhanh hơn mock', 'Fake có hành vi thật nên test mô tả nghiệp vụ và không vỡ khi refactor cách gọi; mock dính vào chi tiết lời gọi', 'Mock không dùng được với interface', 'Không khác biệt'], answer: 1, explain: 'Test dựa trên hành vi bền hơn test dựa trên tương tác.' },
        { q: 'Khi nào nên cân nhắc KHÔNG dùng hexagonal?', options: ['Khi có nhiều quy tắc nghiệp vụ phức tạp', 'Dịch vụ CRUD mỏng, nơi các lớp ánh xạ chỉ thêm ma sát mà không bảo vệ quy tắc nào', 'Khi dùng Spring Boot', 'Khi có database'], answer: 1, explain: 'Kiến trúc là sự đánh đổi; chỉ trả chi phí ở nơi có lợi ích.' },
      ],
    },

    /* ───────────────────────── BÀI 71 ───────────────────────── */
    71: {
      time: '150 phút', level: 'Chuyên gia',
      goals: [
        'Hiểu DDD chiến lược: ngôn ngữ chung, bounded context, context map',
        'Hiểu DDD chiến thuật: entity, value object, aggregate, domain service, repository, domain event',
        'Mô hình hoá module lending: aggregate nhỏ, bất biến được bảo vệ, tham chiếu giữa aggregate bằng ID',
        'Dùng record Java 25 cho value object; phát domain event từ aggregate với Spring Data',
        'Nhận diện mô hình anemic và biết khi DDD không đáng',
      ],
      blocks: [
        h('1. DDD là gì và khi nào đáng dùng'),
        p('<strong>Domain-Driven Design</strong> (Eric Evans, 2003) đặt trọng tâm phát triển vào một <em>mô hình miền</em> hiểu sâu các quy trình và quy tắc của lĩnh vực. Theo Martin Fowler, DDD "đặc biệt phù hợp với miền phức tạp", nơi có nhiều logic lộn xộn cần được tổ chức. Ý tưởng trung tâm là <strong>Ubiquitous Language</strong> (ngôn ngữ chung): thuật ngữ của lĩnh vực được đưa thẳng vào phần mềm. Mô hình được xây và tiến hoá <em>trong code</em> suốt vòng đời sản phẩm, không phải vẽ một lần trên giấy.'),
        table(['', 'DDD chiến lược', 'DDD chiến thuật'], [
          ['Câu hỏi', 'Chia hệ thống thành các phần thế nào? Ai là chủ của mô hình nào?', 'Trong một phần, viết mô hình bằng những khối xây dựng nào?'],
          ['Khái niệm', 'Ubiquitous Language, Bounded Context, Context Map, tích hợp giữa các context', 'Entity, Value Object, Aggregate, Domain Service, Repository, Domain Event, Factory'],
          ['Mức dùng', 'Hữu ích cho mọi hệ thống nhiều phần/nhiều nhóm', 'Chỉ đáng khi miền thật sự phức tạp'],
        ]),
        note('Fowler lưu ý các ý niệm cốt lõi của DDD mang tính khái niệm và áp dụng với mọi cách lập trình, nhất là <em>chiến lược</em> (Bounded Context). Nhiều đội lấy các khối xây dựng chiến thuật mà bỏ qua ngôn ngữ chung và ranh giới, tức là bỏ phần giá trị nhất. Hãy bắt đầu từ ngôn ngữ và ranh giới.'),

        h('2. Chiến lược: ngôn ngữ chung và bounded context'),
        h3('Ubiquitous Language'),
        ul([
          'Ngôn ngữ chung, chặt chẽ giữa lập trình viên và chuyên gia nghiệp vụ, dựa trên chính mô hình miền trong phần mềm. Phải chặt chẽ vì phần mềm không chịu được mơ hồ.',
          'Dùng nó khi nói chuyện với chuyên gia nghiệp vụ cũng là một cách <em>kiểm tra mô hình</em>: nếu họ thấy thuật ngữ gượng gạo thì mô hình sai.',
          'Ví dụ: thủ thư nói "<strong>cho mượn</strong>" và "<strong>gia hạn</strong>", không nói "tạo bản ghi" hay "cập nhật ngày". Tên phương thức phải là <code>loan.renew()</code>, không phải <code>loan.setDueDate(...)</code>.',
        ]),
        h3('Bounded Context'),
        p('Trong miền lớn, các nhóm dùng từ vựng khác nhau; cùng một từ có nghĩa khác nhau. Theo Fowler (trích Evans), thống nhất toàn bộ mô hình của miền lớn là không khả thi hoặc không hiệu quả về chi phí; DDD chia thành các <strong>Bounded Context</strong>, mỗi cái có một mô hình thống nhất riêng. Ranh giới thường do <em>văn hoá con người</em> (ngôn ngữ đổi) quyết định.'),
        table(['Từ', 'Trong context Catalog (biên mục)', 'Trong context Lending (cho mượn)', 'Trong context Members (hội viên)'], [
          ['<strong>Book</strong>', 'Tác phẩm: tiêu đề, tác giả, ISBN, mô tả, thể loại', 'Không dùng "Book"; chỉ quan tâm <code>Copy</code> (bản sao vật lý có mã vạch, tình trạng, đang rảnh hay đang mượn)', '—'],
          ['<strong>Member</strong>', '—', '<code>Borrower</code>: ai, được mượn tối đa mấy cuốn, có nợ phạt không', '<code>Member</code>: hồ sơ, liên hệ, loại thẻ, ngày hết hạn'],
          ['<strong>Status</strong>', 'Xuất bản / ngừng phát hành', 'Rảnh / đang mượn / mất / hỏng', 'Hoạt động / tạm khoá / hết hạn'],
        ]),
        ul([
          'Cùng một thực thể đời thực xuất hiện ở nhiều context <strong>với mô hình khác nhau</strong>, có ánh xạ giữa chúng. Đó là lý do <em>không</em> làm một lớp <code>Book</code> khổng lồ dùng khắp nơi.',
          '<strong>Context Map</strong> mô tả quan hệ giữa các context: ai phụ thuộc ai, ai là thượng nguồn/hạ nguồn. Fowler: vẽ một bản đồ thường đáng công.',
          '<strong>Anti-Corruption Layer (ACL)</strong>: lớp dịch ở rìa context để mô hình bên ngoài (ví dụ phản hồi của isbn-service) không "làm bẩn" mô hình của mình. Chính là adapter ra (bài 70).',
          'Các context này trở thành <strong>module</strong> trong modular monolith (bài 72), và có thể trở thành <strong>dịch vụ</strong> sau này (bài 73).',
        ]),

        h('3. Chiến thuật: khối xây dựng'),
        h3('Value Object: bất biến, so sánh theo giá trị'),
        p('Theo Fowler: đối tượng bằng nhau vì <em>giá trị thuộc tính</em> bằng nhau (điểm, tiền, khoảng ngày) là value object; chúng <strong>nên bất biến</strong> để tránh lỗi aliasing; muốn đổi thì tạo đối tượng mới. Thay kiểu nguyên thuỷ (số điện thoại là <code>String</code>) bằng value object cho tính tường minh, kiểm tra kiểu, nơi đặt validation. <strong>Record Java</strong> làm việc này gần như miễn phí:'),
        code(J`
public record Isbn(String value) {
    public Isbn {                                   // compact constructor: validate NGAY khi tạo (bài 9)
        Objects.requireNonNull(value);
        String digits = value.replace("-", "");
        if (!digits.matches("\\d{13}") || !validChecksum(digits)) {
            throw new IllegalArgumentException("ISBN không hợp lệ: " + value);
        }
        value = digits;                             // chuẩn hoá
    }
    private static boolean validChecksum(String d) { /* ISBN-13 */ return true; }
}

public record LoanId(UUID value) {
    public static LoanId newId() { return new LoanId(UUID.randomUUID()); }
}
public record MemberId(UUID value) {}

public record Money(BigDecimal amount, Currency currency) {
    public Money {
        Objects.requireNonNull(amount); Objects.requireNonNull(currency);
        if (amount.scale() > currency.getDefaultFractionDigits()) throw new IllegalArgumentException("Sai số lẻ");
    }
    public Money plus(Money other) {
        if (!currency.equals(other.currency)) throw new IllegalArgumentException("Khác tiền tệ");
        return new Money(amount.add(other.amount), currency);       // trả bản MỚI
    }
}
`),
        tip('Lợi ích thực tế: một khi <code>Isbn</code> tồn tại thì <em>mọi nơi nhận <code>Isbn</code> đều biết nó hợp lệ</em>. Không còn <code>validateIsbn(String)</code> rải rác, và không thể nhầm thứ tự tham số <code>(String memberId, String isbn)</code> vì hai kiểu khác nhau (<code>MemberId</code>, <code>Isbn</code>).'),
        h3('Entity và Aggregate'),
        ul([
          '<strong>Entity</strong>: có <em>danh tính</em> xuyên suốt thời gian và các biểu diễn khác nhau; hai khoản mượn khác nhau dù cùng hội viên và cùng sách. (Fowler: thuật ngữ này bị lạm dụng, "entity" thường bị hiểu là bảng DB; ở đây nghĩa là Evans.)',
          '<strong>Aggregate</strong>: một cụm đối tượng miền được coi là <em>một đơn vị</em> (ví dụ đơn hàng + các dòng). Một thành viên là <strong>aggregate root</strong>; bên ngoài chỉ giữ tham chiếu tới root, và root bảo đảm tính toàn vẹn của cả cụm. Tải và lưu <em>cả aggregate</em>.',
          'Fowler: <strong>"giao dịch không nên vượt ranh giới aggregate"</strong>. Spring Data JDBC cũng nói tham chiếu giữa các aggregate <em>không</em> được bảo đảm nhất quán tức thời, chỉ nhất quán cuối cùng (eventually consistent).',
          'Spring Data khuyến nghị <strong>một Repository cho mỗi aggregate root</strong>; ở Spring Data JDBC, mọi entity tới được từ root đều thuộc aggregate đó.',
          'Aggregate không phải collection: Fowler nhấn mạnh nó là khái niệm miền (đơn hàng, lượt khám), không phải lớp tập hợp chung.',
        ]),
        code(J`
// domain/Loan.java — AGGREGATE ROOT: tự bảo vệ bất biến, hành vi tên theo ngôn ngữ nghiệp vụ
public class Loan {

    public enum Status { ACTIVE, RETURNED }

    private final LoanId id;
    private final MemberId memberId;              // tham chiếu aggregate khác BẰNG ID, không giữ đối tượng
    private final Isbn isbn;
    private final LocalDate borrowedOn;
    private LocalDate dueDate;
    private int renewals;
    private Status status = Status.ACTIVE;
    private LocalDate returnedOn;

    private final List<Object> domainEvents = new ArrayList<>();

    private Loan(LoanId id, MemberId memberId, Isbn isbn, LocalDate borrowedOn, LocalDate dueDate) {
        this.id = id; this.memberId = memberId; this.isbn = isbn;
        this.borrowedOn = borrowedOn; this.dueDate = dueDate;
    }

    /** Factory: tên theo ngôn ngữ chung, ghi nhận sự kiện */
    public static Loan start(MemberId memberId, Isbn isbn, LocalDate today, Period period) {
        Loan loan = new Loan(LoanId.newId(), memberId, isbn, today, today.plus(period));
        loan.domainEvents.add(new BookBorrowed(loan.id, memberId, isbn, loan.dueDate));
        return loan;
    }

    public void renew(LocalDate today, Period extension) {
        if (status != Status.ACTIVE)          throw new IllegalStateException("Khoản mượn đã đóng");
        if (today.isAfter(dueDate))           throw new IllegalStateException("Đã quá hạn, không gia hạn được");
        if (renewals >= 2)                    throw new IllegalStateException("Tối đa 2 lần gia hạn");
        dueDate = dueDate.plus(extension);
        renewals++;
    }

    public void giveBack(LocalDate today) {
        if (status == Status.RETURNED) return;                      // idempotent
        status = Status.RETURNED; returnedOn = today;
        domainEvents.add(new BookReturned(id, memberId, isbn, today, today.isAfter(dueDate)));
    }

    public LoanId id() { return id; }
    public LocalDate dueDate() { return dueDate; }
    // KHÔNG có setDueDate(..), setStatus(..): trạng thái chỉ đổi qua hành vi có quy tắc

    @DomainEvents
    Collection<Object> domainEvents() { return List.copyOf(domainEvents); }

    @AfterDomainEventPublication
    void clearDomainEvents() { domainEvents.clear(); }
}
`),
        warn('<strong>Giữ aggregate nhỏ.</strong> Cám dỗ lớn nhất là nhét mọi thứ vào một aggregate "Member" chứa danh sách <code>Loan</code>, <code>Fine</code>, <code>Reservation</code>… rồi lazy-load cả nghìn khoản mượn chỉ để thêm một. Ở trên, <code>Loan</code> là aggregate riêng, tham chiếu <code>MemberId</code> bằng ID. Quy tắc "tối đa 5 khoản mượn" liên quan <em>nhiều</em> <code>Loan</code> nên không phải bất biến của riêng aggregate nào: đặt trong <code>LoanPolicy</code> (domain service) kiểm tra ở use case và <em>chấp nhận nhất quán cuối cùng</em> hoặc khoá ở tầng dữ liệu nếu cần chặt (bài 41, 75).'),
        h3('Domain Service, Repository, Factory'),
        ul([
          '<strong>Domain Service</strong>: thao tác nghiệp vụ không thuộc riêng một entity/value object (như <code>LoanPolicy.limitReached(loans)</code>). Không giữ trạng thái; không phải "lớp <code>XService</code> chứa mọi thứ".',
          '<strong>Application Service</strong> (use case, bài 70) mỏng: tải aggregate, gọi hành vi, lưu, phát sự kiện. Evans (trích Fowler): tầng ứng dụng giữ mỏng, <em>không</em> chứa quy tắc nghiệp vụ, chỉ điều phối.',
          '<strong>Repository</strong>: giống một "tập hợp" các aggregate cùng loại; port ra của lõi (bài 70).',
          '<strong>Factory</strong>: tạo aggregate ở trạng thái hợp lệ (<code>Loan.start(...)</code>).',
        ]),

        h('4. Domain event và Spring Data'),
        p('Domain event ghi nhận <em>điều đã xảy ra</em> trong miền, đặt tên thì quá khứ: <code>BookBorrowed</code>, <code>BookReturned</code>. Chúng là <strong>sự kiện nghiệp vụ</strong> (không phải thông điệp kỹ thuật) và là cách các context/module nói chuyện với nhau mà không biết nhau (bài 72, 74).'),
        code(J`
public record BookBorrowed(LoanId loanId, MemberId memberId, Isbn isbn, LocalDate dueDate) {}
public record BookReturned(LoanId loanId, MemberId memberId, Isbn isbn, LocalDate returnedOn, boolean late) {}
`),
        ul([
          'Spring Data hỗ trợ aggregate root phát sự kiện: phương thức gắn <code>@DomainEvents</code> trả về một sự kiện hoặc một collection sự kiện và <strong>không được có tham số</strong>; phương thức gắn <code>@AfterDomainEventPublication</code> được gọi sau khi mọi sự kiện đã được phát, thường để xoá danh sách (như ở <code>Loan</code> trên).',
          '<strong>Khi nào sự kiện được phát?</strong> Theo tài liệu Spring Data Commons, các phương thức đó được gọi khi bạn gọi <code>save(…)</code>, <code>saveAll(…)</code>, <code>delete(…)</code>, <code>deleteAll(…)</code>, <code>deleteAllInBatch(…)</code>, <code>deleteInBatch(…)</code> của repository. <strong><code>deleteById(…)</code> không nằm trong danh sách</strong> vì bản triển khai có thể chỉ phát câu lệnh xoá mà không có instance.',
          'Trang tài liệu <em>không</em> nói gì thêm về thời điểm so với giao dịch. Nếu cần sự kiện chỉ chạy <em>sau khi commit</em>, hãy dùng <code>@TransactionalEventListener</code> (hoặc Spring Modulith, bài 72, cho cả độ bền). Tôi không tìm được tài liệu chính thức mô tả chính xác điều này ở trang domain events, nên hãy tự kiểm chứng bằng test với cấu hình của bạn.',
          'Spring Data còn có lớp tiện ích <code>AbstractAggregateRoot</code> (phương thức <code>registerEvent</code>) giúp khỏi viết thủ công; trang tài liệu tôi đọc <em>không đề cập</em>, nên kiểm tra Javadoc phiên bản bạn dùng trước khi dựa vào nó.',
        ]),

        h('5. Mô hình domain và JPA'),
        ul([
          '<strong>Cách 1: tách</strong> <code>Loan</code> (domain thuần) và <code>LoanJpaEntity</code> (adapter) + ánh xạ (bài 70). Domain sạch tuyệt đối, đổi lấy chi phí ánh xạ.',
          '<strong>Cách 2: gộp thực dụng</strong>: <code>Loan</code> vừa là domain vừa là <code>@Entity</code>. Ít code hơn, nhưng domain biết JPA (constructor mặc định, trường không final, proxy lazy). Chấp nhận được nếu nhóm thống nhất và domain không bị JPA "dắt mũi" (đừng để mô hình bị bóp méo chỉ vì ORM).',
          '<strong>Spring Data JDBC</strong> khớp DDD tự nhiên hơn JPA: nó coi toàn bộ phần tới được từ root là một aggregate, tải/lưu cả aggregate và không có lazy loading ngầm (nhưng hiện lưu bằng cách xoá và tạo lại các thực thể được tham chiếu, theo tài liệu).',
          'Dù chọn gì: <strong>tham chiếu giữa aggregate bằng ID</strong>, một repository cho một aggregate root, giao dịch nằm trong một aggregate.',
        ]),

        h('6. Mô hình anemic: dấu hiệu và hệ quả'),
        code(J`
// ANEMIC: lớp "miền" chỉ là túi getter/setter, mọi logic ở service
@Entity class Loan { LocalDate dueDate; int renewals; String status; /* getters, setters */ }

@Service class LoanService {
    void renew(Long id) {
        Loan l = repo.findById(id).orElseThrow();
        if (!"ACTIVE".equals(l.getStatus())) throw new IllegalStateException();
        if (l.getRenewals() >= 2) throw new IllegalStateException();
        l.setDueDate(l.getDueDate().plusDays(14));
        l.setRenewals(l.getRenewals() + 1);
        repo.save(l);
    }
}
// Bất kỳ code nào cũng có thể gọi l.setStatus("RETURNED") hoặc setRenewals(-5): quy tắc không được bảo vệ.
`, { lang: 'java', title: 'Anti-pattern (so với Loan ở mục 3)' }),
        ul([
          'Fowler gọi đây là <strong>Anemic Domain Model</strong>, một anti-pattern: đối tượng miền có tên của miền, quan hệ phong phú, nhưng <em>gần như không có hành vi</em>; toàn bộ logic ở service. Bạn trả mọi chi phí của mô hình miền (nhất là ánh xạ O/R) mà không nhận lợi ích: thực chất là Transaction Script.',
          'Fowler cũng lưu ý (cho công bằng): mô hình miền không phải lúc nào cũng là công cụ tốt nhất, và <strong>Transaction Script là lựa chọn hợp lệ</strong> cho logic đơn giản. Vấn đề là <em>giả vờ</em> có mô hình miền mà không có hành vi.',
          'Heuristic của ông: càng nhiều hành vi nằm trong service, càng dễ mất lợi ích của mô hình miền.',
        ]),

        h('7. Đừng làm DDD quá đà'),
        table(['Dấu hiệu bạn đang làm quá', 'Hướng xử lý'], [
          ['Module chỉ CRUD (catalog thêm/sửa/xoá sách) mà bọc aggregate, factory, domain service, domain event', 'Dùng Transaction Script + Spring Data repository: đơn giản và đúng'],
          ['Một aggregate khổng lồ chứa nửa hệ thống', 'Tách nhỏ, tham chiếu bằng ID; nhất quán cuối cùng giữa các aggregate'],
          ['Ngôn ngữ trong code khác ngôn ngữ nghiệp vụ nói (code: "record", "entry"; nghiệp vụ: "cho mượn")', 'Đổi tên theo ngôn ngữ chung, hỏi chuyên gia nghiệp vụ'],
          ['Vẽ bounded context theo tầng kỹ thuật (UI/Service/DB context)', 'Ranh giới theo <em>năng lực nghiệp vụ</em> và ngôn ngữ, không theo công nghệ'],
          ['Áp mọi khối chiến thuật cho mọi context', 'Chỉ dùng cho context cốt lõi phức tạp; context hỗ trợ có thể đơn giản'],
        ]),
        note('Library là ví dụ học tập, miền của nó <strong>không thật sự phức tạp</strong>; chúng ta dùng DDD ở đây để học cách làm. Trong dự án thực, hãy tự hỏi: miền này có đủ quy tắc phức tạp và thay đổi để biện minh cho chi phí không? Nếu chỉ lưu và hiển thị dữ liệu, câu trả lời thường là không.'),
      ],
      summary: [
        'DDD đáng nhất ở phần chiến lược: ngôn ngữ chung và bounded context (mỗi context một mô hình riêng; cùng khái niệm có thể khác nhau giữa các context); chiến thuật chỉ đáng khi miền phức tạp.',
        'Value object (record, bất biến, validate khi tạo), entity (có danh tính), aggregate (cụm có root bảo vệ bất biến), domain service, repository (một cho mỗi root), domain event (tên thì quá khứ).',
        'Giữ aggregate nhỏ; tham chiếu aggregate khác bằng ID; giao dịch không vượt aggregate; nhất quán cuối cùng giữa chúng.',
        'Spring Data: <code>@DomainEvents</code> + <code>@AfterDomainEventPublication</code> khi <code>save/saveAll/delete/…</code> (không phải <code>deleteById</code>).',
        'Tránh mô hình anemic (túi getter/setter + service phình to); nhưng đừng ép DDD lên phần CRUD đơn giản.',
      ],
      exercises: [
        { title: 'Bản đồ context cho Library', desc: 'Cùng đồng đội (hoặc tự đóng vai), liệt kê các thuật ngữ nghiệp vụ của thư viện và chia thành bounded context (ví dụ Catalog, Lending, Members, Notifications, Fines). Với mỗi từ nhập nhằng ("Book", "Member", "Status"), ghi nghĩa trong từng context. Vẽ context map: ai thượng nguồn, ai hạ nguồn.', hint: 'Ranh giới theo ngôn ngữ và năng lực nghiệp vụ, không theo bảng DB.' },
        { title: 'Value object', desc: 'Thay mọi <code>String isbn</code>, <code>Long memberId</code>, <code>BigDecimal fine</code> trong module lending bằng value object (record) có validate. Viết test cho các trường hợp không hợp lệ.', hint: 'Sau khi thay, trình biên dịch sẽ chỉ ra mọi chỗ nhầm tham số.' },
        { title: 'Aggregate Loan', desc: 'Viết <code>Loan</code> như mục 3 với <code>start</code>, <code>renew</code>, <code>giveBack</code>; không có setter công khai. Viết test đơn vị cho từng quy tắc (quá hạn, quá 2 lần gia hạn, trả hai lần).', hint: 'Test không cần Spring; nếu cần thì quy tắc đang nằm sai chỗ.' },
        { title: 'Phát và bắt domain event', desc: 'Cho <code>Loan</code> phát <code>BookBorrowed</code>/<code>BookReturned</code> qua <code>@DomainEvents</code>. Viết test tích hợp: <code>save</code> phát sự kiện, nhưng <code>deleteById</code> thì không. Ghi lại quan sát về thời điểm phát so với commit.', hint: 'Dùng <code>@RecordApplicationEvents</code> của Spring Test để bắt sự kiện.' },
        { title: 'Tìm và sửa mô hình anemic', desc: 'Tìm một lớp trong code Library cũ chỉ có getter/setter và service chứa toàn bộ logic. Chuyển các quy tắc vào lớp miền (hành vi tên theo ngôn ngữ chung), xoá setter không cần. Ghi lại test nào trở nên đơn giản hơn.', hint: 'Bắt đầu từ các câu <code>if</code> trong service chỉ đọc trạng thái của đúng một entity.' },
      ],
      quiz: [
        { q: 'Vì sao <code>Loan</code> giữ <code>MemberId</code> thay vì giữ đối tượng <code>Member</code>?', options: ['Để tiết kiệm bộ nhớ', 'Aggregate tham chiếu aggregate khác bằng ID để giữ ranh giới nhỏ, tránh nạp cả đồ thị và tránh giao dịch vượt aggregate', 'JPA bắt buộc', 'Vì Member là value object'], answer: 1, explain: 'Giữ aggregate nhỏ; quan hệ giữa aggregate là nhất quán cuối cùng.' },
        { q: 'Value object khác entity ở điểm nào?', options: ['Value object luôn có ID', 'Value object bằng nhau khi giá trị thuộc tính bằng nhau và nên bất biến; entity có danh tính xuyên suốt', 'Không khác', 'Entity luôn là record'], answer: 1, explain: 'Hai Isbn cùng giá trị là một; hai khoản mượn khác nhau vẫn khác nhau dù cùng nội dung.' },
        { q: 'Phương thức nào của Spring Data repository KHÔNG kích hoạt <code>@DomainEvents</code> theo tài liệu?', options: ['save', 'saveAll', 'delete', 'deleteById'], answer: 3, explain: 'deleteById không nhận instance aggregate; tài liệu liệt kê rõ các phương thức có kích hoạt.' },
        { q: 'Dấu hiệu rõ nhất của mô hình anemic?', options: ['Dùng record', 'Lớp miền chỉ có getter/setter, mọi quy tắc nằm trong service', 'Có quá nhiều test', 'Dùng Spring Data'], answer: 1, explain: 'Chi phí của mô hình miền mà không có lợi ích: thực chất là Transaction Script.' },
      ],
    },

    /* ───────────────────────── BÀI 72 ───────────────────────── */
    72: {
      time: '170 phút', level: 'Chuyên gia',
      goals: [
        'Hiểu modular monolith và vì sao nó thường là điểm khởi đầu tốt hơn microservices',
        'Cấu trúc ứng dụng thành các application module bằng Spring Modulith và xác minh ranh giới bằng test',
        'Giao tiếp giữa module bằng sự kiện: @ApplicationModuleListener, Event Publication Registry',
        'Kiểm thử từng module (@ApplicationModuleTest, Scenario), sinh tài liệu từ code (Documenter)',
        'Biết giới hạn của "externalization" so với Outbox thật, và cách chuẩn bị tách module thành dịch vụ',
      ],
      blocks: [
        h('1. Modular monolith'),
        p('<strong>Modular monolith</strong> là một ứng dụng triển khai như một khối, nhưng bên trong chia thành các <em>module có ranh giới rõ ràng</em> (mỗi module là một bounded context, bài 71), giao tiếp qua API công khai và sự kiện, không chọc vào ruột nhau. Nó cho bạn phần lớn lợi ích thiết kế của microservices mà không phải trả "thuế" vận hành phân tán.'),
        table(['', 'Monolith "spaghetti"', 'Modular monolith', 'Microservices'], [
          ['Triển khai', 'Một khối', 'Một khối', 'Nhiều dịch vụ'],
          ['Ranh giới', 'Không có/không ai giữ', 'Module, được <strong>kiểm tra tự động</strong>', 'Mạng, tách tiến trình'],
          ['Gọi giữa các phần', 'Gọi tuỳ tiện', 'Gọi hàm (API module) + sự kiện trong tiến trình', 'Gọi qua mạng (có thể lỗi, chậm)'],
          ['Giao dịch', 'Một giao dịch ACID', 'Một giao dịch ACID (hoặc nhất quán cuối cùng theo thiết kế)', 'Không có ACID xuyên dịch vụ (Saga, bài 74)'],
          ['Vận hành', 'Đơn giản', 'Đơn giản', 'Phức tạp (K8s, tracing, discovery…)'],
          ['Khả năng tách sau này', 'Rất khó', 'Dễ hơn nhiều', '—'],
        ]),
        note('Fowler ("Monolith First", 2015): hầu hết câu chuyện microservices thành công đều bắt đầu từ monolith rồi mới tách; các hệ thống xây thẳng bằng microservices từ đầu hầu như đều gặp rắc rối. Lý do chính: microservices có chi phí quản lý cao ("MicroservicePremium") chỉ đáng với hệ thống phức tạp, và cần <em>ranh giới ổn định</em> mà ngay cả kiến trúc sư giỏi cũng khó đoán đúng lúc đầu. Ông ghi chú đây không phải ý kiến thống nhất (có người cho rằng bắt đầu với microservices dựng sẵn nhịp làm việc và đội nhỏ độc lập, nhất là khi thay thế hệ thống cũ), và bằng chứng còn thưa. Ông cũng nhắc: không thể giả định một hệ thống bất kỳ tách được; các trường hợp thành công cần thiết kế module tốt ngay từ đầu.'),

        h('2. Spring Modulith'),
        p('<strong>Spring Modulith</strong> là bộ công cụ có chủ kiến để xây ứng dụng module hoá theo hướng miền với Spring Boot: xác định module theo gói, <em>kiểm tra</em> ranh giới, kiểm thử từng module, giao tiếp bằng sự kiện bền vững, và sinh tài liệu.'),
        warn('<strong>Phiên bản:</strong> tài liệu tham chiếu tôi đọc hiển thị <strong>Spring Modulith 2.2.0</strong> là bản ổn định hiện tại. Ma trận tương thích trong tài liệu đã lỗi thời (dòng mới nhất ghi 2.0 biên dịch với Spring Boot 4.0), nên dòng <strong>2.x là thế hệ dành cho Spring Boot 4</strong> còn 1.x dành cho Boot 3.x; tài liệu <em>không nêu</em> chính xác phiên bản Boot cho 2.2.0 hay phiên bản Java tối thiểu. Hãy dùng BOM và để Maven báo xung đột.'),
        code(J`
<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.springframework.modulith</groupId>
      <artifactId>spring-modulith-bom</artifactId>
      <version>2.2.0</version>
      <type>pom</type>
      <scope>import</scope>
    </dependency>
  </dependencies>
</dependencyManagement>

<dependencies>
  <dependency>   <!-- lõi: API, module model -->
    <groupId>org.springframework.modulith</groupId>
    <artifactId>spring-modulith-starter-core</artifactId>
  </dependency>
  <dependency>   <!-- sự kiện bền vững lưu trong DB qua JPA (cũng có starter-jdbc, -mongodb, -neo4j) -->
    <groupId>org.springframework.modulith</groupId>
    <artifactId>spring-modulith-starter-jpa</artifactId>
  </dependency>
  <dependency>   <!-- kiểm thử module + Documenter -->
    <groupId>org.springframework.modulith</groupId>
    <artifactId>spring-modulith-starter-test</artifactId>
    <scope>test</scope>
  </dependency>
</dependencies>
`, { lang: 'xml' }),

        h('3. Application module theo quy ước gói'),
        ul([
          '<strong>Gói chính</strong> là gói chứa lớp <code>@SpringBootApplication</code>. <strong>Mỗi gói con trực tiếp</strong> của gói chính là một application module (mặc định, <code>spring.modulith.detection-strategy=direct-subpackages</code>).',
          '<strong>Gói gốc của module là API của nó:</strong> kiểu public ở đây là API công khai; kiểu package-private bị ẩn. Gói con (ví dụ <code>lending.internal</code>) là <em>nội bộ</em> và module khác không được tham chiếu.',
          'Trình biên dịch Java không ngăn được việc tham chiếu một lớp public trong <code>internal</code>; <strong>bước xác minh</strong> (mục 4) làm việc đó.',
        ]),
        code(J`
com.acme.library                       (LibraryApplication.java, @SpringBootApplication)
├── catalog                            module "catalog"   — API: BookCatalog, BookSummary
│   └── internal                       (BookEntity, BookRepository, ...)
├── members                            module "members"   — API: MemberDirectory, MemberStatus
│   └── internal
├── lending                            module "lending"   — API: BorrowBookUseCase, BookBorrowed, BookReturned
│   ├── internal
│   └── package-info.java              (khai báo allowedDependencies)
└── notification                       module "notification" — chỉ lắng nghe sự kiện, gần như không có API
    └── internal
`, { lang: 'text' }),
        code(J`
// lending/package-info.java: chỉ cho phép lending dùng API của catalog và members
@org.springframework.modulith.ApplicationModule(allowedDependencies = { "catalog", "members" })
package com.acme.library.lending;
`),
        table(['Cú pháp <code>allowedDependencies</code>', 'Nghĩa'], [
          ['<code>"order"</code>', 'Cho phép gói gốc (API) của module <code>order</code>'],
          ['<code>"order :: spi"</code>', 'Chỉ cho phép <em>named interface</em> <code>spi</code> của order'],
          ['<code>"order :: *"</code>', 'Mọi named interface đã khai báo, nhưng không gồm gói gốc'],
          ['<code>"order :: **"</code>', 'Mọi thứ module phơi ra'],
        ]),
        ul([
          '<strong>Named interface</strong>: <code>@NamedInterface("spi")</code> trên <code>package-info.java</code> của một gói con để phơi gói đó cho module khác (mặc định không có <code>allowedDependencies</code> thì cả gói gốc và gói <code>spi</code> đều truy cập được).',
          '<strong><code>@ApplicationModule(type = Type.OPEN)</code></strong>: mở các phần nội bộ; tài liệu nói dùng chủ yếu cho code cũ đang chuyển dần sang cấu trúc khuyến nghị.',
          'Có thể loại gói khỏi mô hình: <code>ApplicationModules.of(Application.class, JavaClass.Predicates.resideInAPackage("com.example.db"))</code>. Có <strong>module lồng nhau</strong> (từ 1.3) bằng cách gắn <code>@ApplicationModule</code> lên gói con.',
        ]),

        h('4. Xác minh và tài liệu hoá'),
        code(J`
class ModularityTests {

    static ApplicationModules modules = ApplicationModules.of(LibraryApplication.class);

    @Test
    void verifiesModularStructure() {
        modules.verify();                                   // ném lỗi nếu vi phạm
    }

    @Test
    void printModules() {
        modules.forEach(System.out::println);               // in mô hình: "+" = bean phơi ra, "o" = nội bộ
    }

    @Test
    void writeDocumentation() {
        new Documenter(modules)
            .writeModulesAsPlantUml()                       // sơ đồ C4 toàn bộ module
            .writeIndividualModulesAsPlantUml();            // mỗi module + phụ thuộc trực tiếp
    }
}
`),
        p('<code>verify()</code> áp dụng các quy tắc mà tài liệu liệt kê:'),
        ol([
          '<strong>Không có chu trình</strong> ở mức module (đồ thị phụ thuộc phải là DAG).',
          '<strong>Chỉ truy cập module khác qua gói API</strong>: tham chiếu vào gói nội bộ bị từ chối.',
          '<strong>(Tuỳ chọn) chỉ các phụ thuộc được khai báo rõ</strong> qua <code>allowedDependencies</code>.',
        ]),
        ul([
          'Nếu thư viện jMolecules ArchUnit có mặt, quy tắc DDD/kiến trúc của nó được kích hoạt tự động; có thể thêm kiểm tra hexagonal qua <code>VerificationOptions</code> + <code>JMoleculesArchitectureRules</code>.',
          'Lọc vi phạm: <code>modules.detectViolations().filter(...).throwIfPresent()</code>.',
          '<code>Documenter.writeModuleCanvases()</code> sinh <em>canvas</em> cho từng module: gói gốc, bean theo stereotype, aggregate root, sự kiện phát ra và lắng nghe, thuộc tính cấu hình (cần <code>spring-modulith-apt</code> cho Javadoc, <code>spring-boot-configuration-processor</code> cho thuộc tính). Đầu ra nằm ở thư mục <code>spring-modulith-docs</code> trong thư mục build.',
          'Xác minh lúc chạy (<code>spring.modulith.runtime.verification-enabled=true</code>) mặc định tắt và cần <code>spring-modulith-runtime</code>; test xác minh trong CI là đủ cho hầu hết trường hợp.',
        ]),
        tip('Đưa <code>ModularityTests.verifiesModularStructure()</code> vào CI (bài 66): ranh giới được giữ <em>tự động</em> bởi test, đúng tinh thần Cockburn nói ở bài 70, thay vì dựa vào lời hứa.'),

        h('5. Giao tiếp giữa module bằng sự kiện'),
        p('Khi module A cần báo cho B mà không muốn biết B là ai (cho mượn xong → gửi thông báo, cập nhật thống kê), hãy <strong>phát sự kiện</strong>. Theo tài liệu, cách này giúp module gốc không phải biết mọi bên quan tâm và dễ kiểm thử tích hợp module.'),
        code(J`
// lending (phát): sự kiện nằm trong gói API của lending
public record BookBorrowed(LoanId loanId, MemberId memberId, Isbn isbn, LocalDate dueDate) {}

@Service
class BorrowBookService implements BorrowBookUseCase {
    private final ApplicationEventPublisher events;
    // ...
    @Transactional
    public Result borrow(Command cmd) {
        // ... nghiệp vụ như bài 70/71
        events.publishEvent(new BookBorrowed(loan.id(), cmd.memberId(), cmd.isbn(), loan.dueDate()));
        return new Result.Borrowed(loan.id(), loan.dueDate());
    }
}

// notification (nghe): module notification chỉ phụ thuộc kiểu sự kiện của lending
@Component
class LoanNotifications {

    @ApplicationModuleListener
    void on(BookBorrowed event) {
        // gửi email nhắc hạn trả...
    }
}
`),
        p('<code>@ApplicationModuleListener</code> là cách viết gọn cho tổ hợp mà tài liệu ghi rõ:'),
        code(J`
@Async
@Transactional(propagation = Propagation.REQUIRES_NEW)
@TransactionalEventListener
void on(BookBorrowed event) { /* … */ }
`),
        ul([
          'Mặc định việc phát sự kiện là <strong>đồng bộ</strong> trong cùng giao dịch của người phát. <code>@ApplicationModuleListener</code> chạy <strong>không đồng bộ, sau khi giao dịch gốc commit, trong giao dịch riêng</strong>: lỗi ở listener <em>không</em> làm hỏng việc mượn sách.',
          'Hệ quả: <strong>nhất quán cuối cùng</strong>. Ngay sau <code>borrow()</code> trả về, email chưa chắc đã gửi. Thiết kế UI/test phải chấp nhận (dùng <code>Scenario</code>, mục 6).',
        ]),
        h3('Event Publication Registry: độ bền cho sự kiện'),
        p('Vấn đề của <code>@TransactionalEventListener</code> + <code>@Async</code> thuần: nếu ứng dụng sập sau khi commit mà trước khi listener chạy xong, sự kiện <strong>mất</strong>. <strong>Event Publication Registry</strong> giải quyết:'),
        ul([
          'Khi sự kiện được phát, registry ghi <em>một bản ghi cho mỗi listener giao dịch sẽ nhận nó</em>, <strong>trong cùng giao dịch nghiệp vụ</strong> (nên không thể có sự kiện mà không có dữ liệu, hoặc ngược lại).',
          'Listener được bọc bằng một aspect: thành công thì đánh dấu bản ghi <em>hoàn tất</em>; thất bại thì bản ghi còn lại để <strong>thử lại</strong>.',
          'Mỗi bản ghi lưu: sự kiện đã tuần tự hoá JSON, ID listener, loại sự kiện, ngày phát hành, ngày hoàn tất, trạng thái, số lần thử, ngày gửi lại gần nhất. Bảng là <code>EVENT_PUBLICATION</code> (chữ thường trên PostgreSQL).',
          'Bảng sinh tự động bởi bản JDBC trừ khi <code>spring.modulith.events.jdbc.schema-initialization.enabled=false</code>; nó lùi lại nếu bảng đã có (Flyway/Liquibase, bài 45): <strong>trong dự án có Flyway hãy tạo bảng bằng migration</strong> với schema trong phụ lục tài liệu.',
        ]),
        code(J`
-- Schema PostgreSQL theo tài liệu Spring Modulith 2.2.0 (đối chiếu phụ lục tài liệu trước khi dùng)
CREATE TABLE IF NOT EXISTS event_publication
(
  id UUID NOT NULL,
  listener_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  serialized_event TEXT NOT NULL,
  publication_date TIMESTAMP WITH TIME ZONE NOT NULL,
  completion_date TIMESTAMP WITH TIME ZONE,
  status TEXT,
  completion_attempts INT,
  last_resubmission_date TIMESTAMP WITH TIME ZONE,
  PRIMARY KEY (id)
);
`, { lang: 'sql' }),
        table(['Vấn đề / tính năng', 'Cách xử lý (theo tài liệu)'], [
          ['Vòng đời bản ghi (từ 2.0)', 'Trạng thái: <code>PUBLISHED</code>, <code>PROCESSING</code>, <code>COMPLETED</code>, <code>FAILED</code>, <code>RESUBMITTED</code>; <code>ABANDONED</code> (từ 2.2)'],
          ['Gửi lại bản ghi chưa hoàn tất', 'Bean <code>IncompleteEventPublications</code> / <code>FailedEventPublications</code> (<code>resubmit(ResubmissionOptions)</code> có batch size, tuổi tối thiểu, bộ lọc)'],
          ['Gửi lại khi khởi động lại', '<code>spring.modulith.events.republish-outstanding-events-on-restart</code> (mặc định <code>false</code>; <strong>không khuyến nghị khi nhiều instance</strong>, vì các instance tranh nhau gửi lại)'],
          ['Giám sát bản ghi treo', 'Staleness Monitor: <code>spring.modulith.events.staleness.*</code> (mặc định 0 nghĩa là không chạy); <code>AbandonPolicy</code>; <code>spring.modulith.events.resubmission.abandon-after-attempts</code> (mặc định <code>-1</code>)'],
          ['Dọn bản ghi đã xong', '<code>spring.modulith.events.completion-mode</code>: <code>update</code> (mặc định, bản ghi <em>tích luỹ</em> nên phải dọn định kỳ bằng <code>CompletedEventPublications</code>), <code>delete</code>, <code>archive</code> (chuyển sang bảng lưu trữ)'],
        ]),
        warn('<strong>Giao hàng ít nhất một lần (at-least-once):</strong> bản ghi chỉ được đánh dấu xong <em>sau khi</em> listener thành công. Nếu listener thành công nhưng ứng dụng sập trước khi đánh dấu, hoặc bạn gửi lại, listener sẽ chạy <strong>lần nữa</strong>. Listener phải <strong>idempotent</strong> (bài 74). Với bản ghi <code>update</code> mặc định, nhớ có tác vụ dọn dẹp để bảng không phình vô hạn.'),

        h('6. Kiểm thử module'),
        code(J`
// Đặt trong gói của module lending (hoặc gói con)
@ApplicationModuleTest                                   // chỉ khởi động module lending (STANDALONE mặc định)
class LendingModuleTests {

    @MockitoBean CopyAvailability copies;                // module khác: mock thay vì kéo cả module vào
    @MockitoBean MemberDirectory members;

    @Test
    void borrowingPublishesBookBorrowed(Scenario scenario, BorrowBookUseCase borrowBook) {
        when(members.statusOf(MEMBER)).thenReturn(MemberStatus.ACTIVE);
        when(copies.reserveOne(ISBN)).thenReturn(true);

        scenario.stimulate(() -> borrowBook.borrow(new BorrowBookUseCase.Command(MEMBER, ISBN)))
                .andWaitForEventOfType(BookBorrowed.class)
                .matching(e -> e.memberId().equals(MEMBER))
                .toArriveAndVerify(e -> assertThat(e.isbn()).isEqualTo(ISBN));
    }
}
`),
        table(['Bootstrap mode', 'Chạy gì'], [
          ['<code>STANDALONE</code> (mặc định)', 'Chỉ module hiện tại'],
          ['<code>DIRECT_DEPENDENCIES</code>', 'Module + các module nó phụ thuộc trực tiếp'],
          ['<code>ALL_DEPENDENCIES</code>', 'Module + toàn bộ cây phụ thuộc'],
        ]),
        ul([
          'Tài liệu khuyến nghị <strong>mock bean của module khác bằng <code>@MockitoBean</code></strong> thay vì mở rộng phạm vi; nếu phải mock quá nhiều bean của module khác thì đó là dấu hiệu <em>coupling cao</em> và nên thay bằng sự kiện miền.',
          '<code>Scenario</code> được khai báo như tham số của phương thức test. Kích thích bằng <code>scenario.publish(event)</code> hoặc <code>scenario.stimulate(() -> ...)</code>; chờ bằng <code>andWaitForEventOfType(...)</code> hoặc <code>andWaitForStateChange(...)</code>. Bên dưới dùng Awaitility. Mỗi kích thích chạy trong <em>giao dịch mới</em> và <strong>không bị rollback</strong>, nên dọn dữ liệu bằng <code>.andCleanup(...)</code>.',
          '<code>PublishedEvents</code>/<code>AssertablePublishedEvents</code> có thể tiêm vào test để khẳng định sự kiện đã phát.',
          '<strong>Chạy test có nhận biết thay đổi</strong> (từ 1.3, <code>spring-modulith-junit</code>): chỉ chạy test của module bị ảnh hưởng bởi thay đổi; bật trong CI để rút ngắn thời gian.',
        ]),

        h('7. Phát sự kiện ra ngoài (externalization) và Outbox'),
        p('Khi sự kiện cần rời khỏi ứng dụng (sang Kafka, RabbitMQ…), Modulith có <strong>event externalization</strong>: đánh dấu kiểu sự kiện bằng <code>@Externalized</code> và thêm artifact broker.'),
        code(J`
@Externalized("library.loans::#{#this.loanId().value()}")      // $target::$key — cả hai có thể là SpEL
public record BookBorrowed(LoanId loanId, MemberId memberId, Isbn isbn, LocalDate dueDate) {}
`),
        table(['Artifact', 'Broker', 'Ghi chú'], [
          ['<code>spring-modulith-events-kafka</code>', 'Kafka', 'Routing key làm tên topic và khoá bản tin'],
          ['<code>spring-modulith-events-amqp</code>', 'AMQP (RabbitMQ)', 'Routing key làm routing key AMQP; cần khai báo Spring Rabbit'],
          ['<code>spring-modulith-events-jms</code>', 'JMS', 'Không hỗ trợ routing key'],
          ['<code>spring-modulith-events-messaging</code>', 'Spring Messaging <code>MessageChannel</code>', 'Đích phân giải theo tên bean'],
        ]),
        ul([
          'Mặc định chỉ kiểu sự kiện nằm trong gói auto-configuration của Boot <em>và</em> có annotation <code>@Externalized</code>. Đích mặc định là tên kiểu cục bộ của ứng dụng (<code>com.acme.app.sample.SampleEvent</code> → <code>sample.SampleEvent</code>).',
          'Có thể cấu hình bằng bean <code>EventExternalizationConfiguration.externalizing()...</code> (chọn kiểu, ánh xạ, header, khoá).',
          '<code>spring.modulith.events.externalization.serialize-externalization=true</code> gửi từng sự kiện một để tránh đảo thứ tự khi gửi lại.',
          'Tài liệu <strong>không liệt kê SNS/SQS</strong> trong bốn broker được hỗ trợ ở 2.2.0.',
        ]),
        warn('<strong>Đây chưa phải Outbox đúng nghĩa.</strong> Chính tài liệu thừa nhận: cách mặc định (externalization là một transactional listener, được Event Publication Registry bảo vệ) là giải pháp thực dụng, đơn giản nhưng "thiếu các tính năng quan trọng mà lập trình viên mong đợi ở một bản triển khai outbox thực thụ". Từ Modulith 2.1, bạn có thể ủy quyền cho <strong>Namastack Outbox</strong> (chỉ CSDL quan hệ) hoặc <strong>JobRunr</strong> bằng <code>spring-modulith-starter-namastack</code>/<code>-jobrunr</code> và <code>spring.modulith.events.externalization.mode=outbox</code>. Bài 74 giải thích Outbox, relay, và vì sao consumer vẫn phải idempotent.'),

        h('8. Quan sát và vận hành'),
        ul([
          '<code>spring-modulith-starter-insight</code> (runtime) gồm actuator và quan sát: endpoint <code>/actuator/modulith</code> liệt kê module, gói gốc, phụ thuộc (loại <code>DEFAULT</code>, <code>USES_COMPONENT</code>, <code>EVENT_LISTENER</code>).',
          '<code>spring-modulith-observability-core</code> tạo <strong>span Micrometer</strong> cho lời gọi vào API của module (tag <code>module.identifier</code>, <code>module.name</code>, <code>module.invocation-type</code>, <code>module.method</code>) và metric <code>module.events.published</code>; cần backend tracing như bài 61–62.',
          '<code>spring-modulith-moments</code> phát sự kiện theo thời gian (<code>DayHasPassed</code>, <code>HourHasPassed</code>…) để lập lịch nghiệp vụ không cần cron rải rác; có <code>TimeMachine</code> cho test.',
        ]),

        h('9. Từ modular monolith tới microservices'),
        note('Tài liệu Spring Modulith tôi đọc <em>không có</em> mục hướng dẫn khi nào chọn modulith hay microservices, hay cách tách một module thành dịch vụ. Phần dưới là kinh nghiệm chung (có tính tham khảo), kết hợp với "Monolith First" của Fowler, không phải khuyến nghị chính thức của Spring.'),
        ul([
          '<strong>Tách khi có lý do thật:</strong> cần mở rộng độc lập một phần có tải khác hẳn; cần nhịp phát hành riêng cho một nhóm; cần công nghệ/tính cô lập lỗi khác; ranh giới đã ổn định qua thời gian.',
          '<strong>Module dễ tách khi:</strong> giao tiếp với module khác chủ yếu bằng <em>sự kiện</em> (không gọi hàm trực tiếp), dữ liệu riêng (bảng/schema riêng, không join xuyên module), API module nhỏ và ổn định. Đó chính là những gì <code>verify()</code> + <code>allowedDependencies</code> + sự kiện ép bạn làm từ đầu.',
          '<strong>Chuẩn bị từ bây giờ:</strong> mỗi module một schema (hoặc ít nhất tiền tố bảng riêng, không khoá ngoại xuyên module), tham chiếu module khác bằng ID, đồng bộ qua sự kiện, tránh giao dịch xuyên module.',
          '<strong>Khi tách:</strong> thay lời gọi hàm bằng gọi HTTP (bài 73), sự kiện trong tiến trình bằng sự kiện qua broker (<code>@Externalized</code> hoặc Outbox thật, bài 74), và chấp nhận nhất quán cuối cùng.',
        ]),
      ],
      summary: [
        'Modular monolith: một khối triển khai, nhiều module có ranh giới được kiểm tra tự động; thường là điểm khởi đầu tốt hơn microservices (Fowler: Monolith First, kèm các phản biện).',
        'Spring Modulith (2.x cho Boot 4): module = gói con trực tiếp; gói gốc là API, <code>internal</code> là nội bộ; <code>allowedDependencies</code>, <code>@NamedInterface</code>; <code>ApplicationModules.verify()</code> bắt chu trình và truy cập nội bộ.',
        'Sự kiện giữa module: <code>@ApplicationModuleListener</code> (async, sau commit, giao dịch riêng); Event Publication Registry lưu bản ghi cùng giao dịch, thử lại khi lỗi; at-least-once nên listener phải idempotent; cần dọn bản ghi.',
        'Kiểm thử: <code>@ApplicationModuleTest</code> + <code>Scenario</code>, mock module khác; <code>Documenter</code> sinh sơ đồ/canvas; quan sát qua actuator và span.',
        '<code>@Externalized</code> mặc định chưa phải outbox thực thụ (tài liệu tự nhận); outbox thật qua Namastack/JobRunr từ 2.1; chuẩn bị tách dịch vụ bằng dữ liệu riêng, sự kiện, API nhỏ.',
      ],
      exercises: [
        { title: 'Chia Library thành module', desc: 'Thêm <code>spring-modulith-starter-core</code> và chia Library thành bốn module <code>catalog</code>, <code>members</code>, <code>lending</code>, <code>notification</code> theo cấu trúc gói ở mục 3. Viết <code>ModularityTests.verify()</code> và sửa mọi vi phạm (thường là truy cập thẳng repository của module khác).', hint: 'In mô hình bằng <code>modules.forEach(System.out::println)</code> để thấy bean nào phơi ra, bean nào nội bộ.' },
        { title: 'Phá để thấy đỏ', desc: 'Cố tình cho <code>notification</code> import một lớp trong <code>lending.internal</code>, rồi tạo chu trình catalog ⇄ lending. Chạy <code>verify()</code> và ghi lại thông báo lỗi. Thêm <code>allowedDependencies</code> cho lending và chứng minh một phụ thuộc ngoài danh sách bị chặn.', hint: 'Giữ test này trong CI để khoá ranh giới.' },
        { title: 'Từ gọi hàm sang sự kiện', desc: 'Hiện tại lending gọi trực tiếp <code>NotificationService</code>. Đổi thành phát <code>BookBorrowed</code> và để notification nghe bằng <code>@ApplicationModuleListener</code>. Dùng <code>@ApplicationModuleTest</code> + <code>Scenario</code> kiểm chứng sự kiện đến.', hint: 'Notification giờ phụ thuộc kiểu sự kiện của lending, không còn phụ thuộc ngược lại.' },
        { title: 'Độ bền của sự kiện', desc: 'Bật registry với JPA; tạo bảng <code>event_publication</code> bằng Flyway. Cho listener ném lỗi, quan sát bản ghi còn lại với trạng thái lỗi, rồi sửa listener và gửi lại bằng <code>IncompleteEventPublications</code>. Thử cả <code>completion-mode</code> <code>update</code>, <code>delete</code>, <code>archive</code> và ghi lại khác biệt.', hint: 'Cho listener thành công nhưng giả lập sập trước lúc đánh dấu để thấy cùng sự kiện chạy hai lần.' },
        { title: 'Sinh tài liệu và đo', desc: 'Dùng <code>Documenter</code> sinh sơ đồ C4 và canvas; commit vào <code>docs/</code>. Thêm <code>spring-modulith-starter-insight</code> và xem <code>/actuator/modulith</code> cùng các span theo module trong Zipkin/Tempo (bài 61–62).', hint: 'PlantUML sinh ra là văn bản: render bằng plugin hoặc plantuml.com (đừng gửi code nhạy cảm lên dịch vụ ngoài).' },
      ],
      quiz: [
        { q: 'Theo quy ước mặc định của Spring Modulith, application module là gì?', options: ['Mỗi lớp @Service', 'Mỗi gói con trực tiếp của gói chứa @SpringBootApplication', 'Mỗi file Maven', 'Mỗi bean'], answer: 1, explain: 'Gói gốc của module là API; gói con của nó là nội bộ.' },
        { q: '<code>@ApplicationModuleListener</code> khác <code>@EventListener</code> thường ở điểm nào?', options: ['Không khác', 'Chạy bất đồng bộ sau khi giao dịch gốc commit, trong giao dịch riêng, và được registry bảo vệ để thử lại', 'Chỉ chạy trong test', 'Chỉ dùng với Kafka'], answer: 1, explain: 'Tổ hợp @Async + @Transactional(REQUIRES_NEW) + @TransactionalEventListener, kèm bản ghi trong Event Publication Registry.' },
        { q: 'Vì sao listener phải idempotent khi dùng Event Publication Registry?', options: ['Để nhanh hơn', 'Vì giao hàng là ít nhất một lần: sập hoặc gửi lại có thể chạy listener lần nữa dù lần trước đã thành công', 'Vì Spring bắt buộc', 'Không cần idempotent'], answer: 1, explain: 'Bản ghi chỉ đánh dấu xong sau khi listener thành công; khoảng giữa đó dễ trùng lặp.' },
        { q: 'Tài liệu Spring Modulith nói gì về cách externalization mặc định so với Outbox thực thụ?', options: ['Giống hệt', 'Là giải pháp thực dụng, đơn giản nhưng thiếu các tính năng quan trọng của outbox thực thụ; từ 2.1 có thể ủy quyền cho Namastack Outbox hoặc JobRunr', 'Tốt hơn outbox', 'Không liên quan'], answer: 1, explain: 'Chính tài liệu thừa nhận hạn chế và cung cấp chế độ outbox.' },
      ],
    },

  });
})();
