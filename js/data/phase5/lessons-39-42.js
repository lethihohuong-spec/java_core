(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 39 ───────────────────────── */
    39: {
      time: '140 phút', level: 'Trung cấp',
      goals: [
        'Hiểu ORM, JPA và Hibernate khác nhau thế nào; cấu hình Spring Data JPA với PostgreSQL',
        'Viết entity đúng cách (constructor, equals/hashCode, @Version, enum, thời gian) và biết vòng đời của entity',
        'Dùng JpaRepository: query method, @Query, @Modifying, phân trang, projection',
        'Nắm dirty checking, persistence context và các thay đổi của Hibernate 7 / Spring Data JPA 4 cần biết',
      ],
      blocks: [
        h('1. JPA, Hibernate và Spring Data JPA'),
        table(['Tầng', 'Là gì', 'Bạn dùng để'], [
          ['<strong>JPA</strong> (Jakarta Persistence 3.2)', 'Đặc tả chuẩn: annotation (<code>@Entity</code>…), <code>EntityManager</code>, JPQL', 'Khai báo ánh xạ object ⇄ bảng'],
          ['<strong>Hibernate ORM 7.x</strong>', 'Cài đặt JPA phổ biến nhất (Boot 4 dùng sẵn)', 'Sinh SQL, quản lý persistence context, lazy loading'],
          ['<strong>Spring Data JPA 4.x</strong>', 'Lớp tiện ích bên trên: chỉ cần khai báo interface repository', 'Viết CRUD, query, phân trang gần như không cần code'],
        ]),
        p('<strong>ORM</strong> (Object-Relational Mapping) cho phép bạn thao tác trên object Java thay vì viết SQL cho từng thao tác đọc/ghi thông thường. Nó tiện, nhưng <em>không thay thế</em> việc hiểu SQL: bạn đã học nền tảng ở bài 26 và vẫn cần nó để chẩn đoán hiệu năng (bài 40) và viết báo cáo (bài 43).'),
        warn('Boot 4 / Hibernate 7 yêu cầu <strong>Jakarta Persistence 3.2</strong> và Java 17+. Nhiều bài viết cũ dùng <code>javax.persistence.*</code> (đã bỏ từ lâu) hoặc API Hibernate 5/6. Khi tìm kiếm, hãy kiểm tra phiên bản của bài viết.'),

        h('2. Cấu hình dự án'),
        code(J`
<dependencies>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa</artifactId>
  </dependency>
  <dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>postgresql</artifactId>
    <scope>runtime</scope>                      <!-- driver chỉ cần lúc chạy (bài 24) -->
  </dependency>
  <dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa-test</artifactId>     <!-- Boot 4: test starter theo công nghệ -->
    <scope>test</scope>
  </dependency>
</dependencies>
`, { lang: 'xml' }),
        code(J`
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/library
    username: library
    password: §{DB_PASSWORD:dev}                # mật khẩu dev chỉ để học; thật thì từ biến môi trường
    hikari:
      maximum-pool-size: 10                     # connection pool (HikariCP, mặc định)
  jpa:
    open-in-view: false                         # xem mục 7
    hibernate:
      ddl-auto: validate                        # Hibernate chỉ KIỂM TRA schema khớp entity, không tự sửa
    properties:
      hibernate:
        format_sql: true

logging:
  level:
    org.hibernate.SQL: DEBUG                    # in câu SQL Hibernate sinh ra
`, { lang: 'yaml', title: 'application.yml' }),
        table(['<code>ddl-auto</code>', 'Hành vi', 'Dùng khi'], [
          ['<code>none</code>', 'Không làm gì', 'Production (schema do Flyway quản lý)'],
          ['<code>validate</code>', 'Kiểm tra schema khớp entity; sai thì không khởi động', '<strong>Khuyến nghị</strong> cùng với Flyway (bài 42)'],
          ['<code>update</code>', 'Tự thêm bảng/cột còn thiếu', 'Chỉ prototype; khó kiểm soát, không xoá/đổi gì'],
          ['<code>create</code>, <code>create-drop</code>', 'Xoá và tạo lại schema', 'Test với DB tạm; <strong>tuyệt đối không</strong> trên dữ liệu thật'],
        ]),
        tip('Bài 42 sẽ để Flyway quản lý schema; Hibernate chỉ <code>validate</code>. Đừng để Hibernate tự sửa database: bạn sẽ mất kiểm soát lịch sử thay đổi.'),

        h('3. Viết entity'),
        p('Entity là class ánh xạ tới một bảng. <strong>Không dùng <code>record</code> làm entity</strong> (bài 9): JPA cần constructor không tham số và có thể cần thay đổi trạng thái/tạo proxy lazy.'),
        code(J`
@Entity
@Table(name = "members")
@EntityListeners(AuditingEntityListener.class)
public class Member {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)         // PostgreSQL GENERATED ... AS IDENTITY
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)                                // KHÔNG dùng ORDINAL (bài 8)
    @Column(nullable = false, length = 20)
    private MemberStatus status = MemberStatus.ACTIVE;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private Instant createdAt;                                  // timestamptz ⇄ Instant (bài 16, 26)

    @Version
    private long version;                                       // khoá lạc quan (bài 41)

    protected Member() { }                                      // JPA cần; protected để code thường không dùng

    public Member(String name, String email) {
        this.name = Objects.requireNonNull(name);
        this.email = Objects.requireNonNull(email).strip().toLowerCase();
    }

    public void rename(String newName) {                        // hành vi có nghĩa, không phải setter tuỳ tiện
        this.name = Objects.requireNonNull(newName);
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getName() { return name; }
    public MemberStatus getStatus() { return status; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Member other)) return false;         // instanceof an toàn với proxy lazy
        return id != null && id.equals(other.id);               // chỉ so sánh id khi đã có
    }

    @Override
    public int hashCode() { return getClass().hashCode(); }     // hằng số: không đổi khi id từ null → có giá trị
}
`, { title: 'Member.java' }),
        code(J`
@SpringBootApplication
@EnableJpaAuditing                              // bật @CreatedDate / @LastModifiedDate
@ConfigurationPropertiesScan
public class LibraryApplication { … }
`),
        ul([
          '<strong>Class không <code>final</code></strong>, có constructor không tham số (<code>protected</code> là đủ): Hibernate cần tạo subclass proxy cho lazy loading.',
          '<strong>Truy cập bằng field</strong> (đặt annotation trên field): đơn giản và không bị ép tạo getter/setter cho mọi thứ.',
          '<strong>Không bơm setter cho mọi field.</strong> Dùng constructor để bảo đảm trạng thái hợp lệ và method nghiệp vụ (<code>rename</code>, <code>markReturned</code>) để thay đổi.',
          '<strong><code>equals</code>/<code>hashCode</code></strong> dựa trên id (khi đã có) và <code>hashCode</code> hằng số theo class: mẫu an toàn khi id được gán sau lúc <code>persist</code>. Đừng dùng <code>@Data</code>/Lombok sinh equals trên mọi field (kéo theo lazy loading ngoài ý muốn).',
          '<strong>Thời gian:</strong> <code>Instant</code> ⇄ <code>timestamptz</code>; <code>LocalDate</code> ⇄ <code>date</code>; tiền: <code>BigDecimal</code> ⇄ <code>numeric</code>.',
          '<strong>Khoá chính:</strong> <code>IDENTITY</code> đơn giản nhưng tắt batch insert; <code>GenerationType.UUID</code> sinh khoá ở phía ứng dụng (không cần round-trip, nhưng UUID ngẫu nhiên làm index kém cục bộ); <code>SEQUENCE</code> + <code>@SequenceGenerator</code> cho hiệu năng ghi hàng loạt.',
        ]),
        note('<strong>Hibernate 7 siết chặt kiểm tra mô hình:</strong> tổ hợp annotation không hợp lệ (ví dụ <code>@Basic</code> + <code>@ManyToOne</code>), annotation đặt sai chỗ, hay <code>@Id</code> kết hợp <code>AttributeConverter</code> nay <em>gây lỗi khi khởi động</em> thay vì lặng lẽ bị bỏ qua. Nếu nâng cấp từ dự án cũ gặp lỗi mô hình, đây thường là lý do.'),

        h('4. Vòng đời entity và persistence context'),
        code(J`
new Member(...)            persist()                    commit / flush
 TRANSIENT  ───────────►  MANAGED  ───────────────────►  (INSERT/UPDATE xuống DB)
 (chưa biết tới JPA)      (được theo dõi trong persistence context)
                              │  ▲
                   remove()   │  │ merge()
                              ▼  │
                          REMOVED   DETACHED  (ra khỏi transaction/đóng EntityManager)
`, { lang: 'text' }),
        p('<strong>Persistence context</strong> (bộ nhớ đệm cấp 1) giữ các entity đang được quản lý trong một transaction. Hai điều quan trọng:'),
        ul([
          '<strong>Identity map:</strong> trong cùng transaction, <code>findById(1)</code> hai lần trả về <em>cùng một object</em> và chỉ truy vấn DB một lần.',
          '<strong>Dirty checking:</strong> khi commit, Hibernate so sánh trạng thái entity với bản chụp ban đầu và <em>tự sinh <code>UPDATE</code></em> cho những thay đổi. Bạn không cần gọi <code>save()</code> cho entity đang managed.',
        ]),
        code(J`
@Service
class MemberService {
    private final MemberRepository members;
    MemberService(MemberRepository members) { this.members = members; }

    @Transactional
    public void rename(long id, String newName) {
        Member m = members.findById(id).orElseThrow(() -> new MemberNotFoundException(id));
        m.rename(newName);                    // KHÔNG cần members.save(m): dirty checking tự UPDATE khi commit
    }
}
`),
        warn('Ngoài transaction, entity là <strong>detached</strong>: sửa nó không còn tự lưu và truy cập quan hệ lazy sẽ ném <code>LazyInitializationException</code> (bài 40). Ở bài 41 bạn sẽ thấy <code>@Transactional</code> đặt ranh giới này.'),

        h('5. Repository'),
        code(J`
public interface MemberRepository extends JpaRepository<Member, Long> {

    // 1) Query method: Spring Data đọc TÊN method để sinh truy vấn
    Optional<Member> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<Member> findByNameContainingIgnoreCaseOrderByNameAsc(String part);
    Page<Member> findByCreatedAtAfter(Instant since, Pageable pageable);
    long countByStatus(MemberStatus status);

    // 2) @Query với JPQL (ngôn ngữ truy vấn theo entity, không phải theo bảng)
    @Query("""
           select m from Member m
           where lower(m.name) like lower(concat('%', :q, '%'))
              or lower(m.email) like lower(concat('%', :q, '%'))
           """)
    Page<Member> search(@Param("q") String q, Pageable pageable);

    // 3) Cập nhật hàng loạt: chạy thẳng SQL, bỏ qua persistence context
    @Modifying(clearAutomatically = true)
    @Query("update Member m set m.status = :status where m.createdAt < :before")
    int deactivateOlderThan(@Param("before") Instant before, @Param("status") MemberStatus status);
}
`, { title: 'MemberRepository.java' }),
        p('<code>JpaRepository</code> đã có sẵn: <code>save</code>, <code>saveAll</code>, <code>findById</code>, <code>findAll</code>, <code>findAll(Pageable)</code>, <code>existsById</code>, <code>count</code>, <code>deleteById</code>, <code>getReferenceById</code>, <code>flush</code>… Bạn không viết class cài đặt: Spring tạo proxy lúc khởi động (và với Spring Data JPA 4, có thể sinh sẵn lúc build, xem mục 7).'),
        table(['Từ khoá trong tên method', 'Nghĩa', 'Ví dụ'], [
          ['<code>findBy</code> / <code>existsBy</code> / <code>countBy</code> / <code>deleteBy</code>', 'Loại thao tác', '<code>countByStatus</code>'],
          ['<code>And</code>, <code>Or</code>', 'Kết hợp điều kiện', '<code>findByNameAndStatus</code>'],
          ['<code>IgnoreCase</code>', 'Không phân biệt hoa thường', '<code>findByEmailIgnoreCase</code>'],
          ['<code>Containing</code>, <code>StartingWith</code>, <code>EndingWith</code>, <code>Like</code>', 'Tìm chuỗi', '<code>findByNameContaining</code>'],
          ['<code>GreaterThan</code>, <code>LessThan</code>, <code>Between</code>, <code>After</code>, <code>Before</code>', 'So sánh', '<code>findByCreatedAtAfter</code>'],
          ['<code>In</code>, <code>IsNull</code>, <code>True</code>/<code>False</code>', 'Tập hợp, null, boolean', '<code>findByStatusIn</code>'],
          ['<code>OrderBy…Asc/Desc</code>, <code>Top</code>/<code>First</code>', 'Sắp xếp, giới hạn', '<code>findTop5ByOrderByCreatedAtDesc</code>'],
          ['<code>Address_ZipCode</code>', 'Thuộc tính lồng nhau (gạch dưới để rõ ràng)', '<code>findByAddress_ZipCode</code>'],
        ]),
        tip('Tên method dài quá 3 điều kiện thì chuyển sang <code>@Query</code> hoặc Specification: dễ đọc hơn và không phụ thuộc quy ước đặt tên. Tên sai thuộc tính sẽ <em>fail ngay khi khởi động</em> chứ không phải lúc chạy: một lợi ích của việc kiểm tra sớm.'),
        h3('Phân trang và sắp xếp'),
        code(J`
Pageable pageable = PageRequest.of(page, size, Sort.by("name").ascending());     // page tính từ 0
Page<Member> result = members.search("an", pageable);

result.getContent();          // dữ liệu của trang
result.getTotalElements();    // tổng số bản ghi (cần thêm một truy vấn COUNT)
result.getTotalPages();
result.hasNext();

// Controller trả về PageResponse của bài 33
return new PageResponse<>(result.map(this::toResponse).getContent(), page, size, result.getTotalElements());
`),
        table(['Kiểu trả về', 'Chi phí', 'Dùng khi'], [
          ['<code>List&lt;T&gt;</code>', 'Không có COUNT', 'Không cần biết tổng'],
          ['<code>Slice&lt;T&gt;</code>', 'Lấy thêm 1 dòng để biết còn trang sau', '"Tải thêm" / cuộn vô hạn'],
          ['<code>Page&lt;T&gt;</code>', 'Thêm truy vấn COUNT (đắt trên bảng lớn)', 'Cần tổng số và số trang'],
          ['<code>Window&lt;T&gt;</code> (<code>ScrollPosition</code>)', 'Theo offset hoặc <strong>keyset</strong> (ổn định, nhanh với dữ liệu lớn)', 'Danh sách rất dài; keyset chưa dùng được với <code>@Query</code> dạng chuỗi'],
        ]),
        warn('Phân trang bằng <code>offset</code> chậm dần khi trang càng sâu (DB phải bỏ qua mọi dòng trước đó), và có thể trùng/sót dòng nếu dữ liệu thay đổi giữa hai lần gọi. Với danh sách lớn hãy cân nhắc <code>Window</code> + <code>ScrollPosition.keyset()</code> (bài 27: phân trang bằng cursor).'),
        h3('Projection: chỉ lấy cột cần thiết'),
        code(J`
public record MemberSummary(Long id, String name) { }                      // DTO projection (record)

public interface MemberRepository extends JpaRepository<Member, Long> {
    List<MemberSummary> findByStatus(MemberStatus status);                  // chỉ SELECT id, name
    <T> List<T> findByNameStartingWith(String prefix, Class<T> type);       // chọn projection lúc gọi
}

var names = members.findByNameStartingWith("An", MemberSummary.class);
var full  = members.findByNameStartingWith("An", Member.class);
`),
        note('Projection tránh kéo cả entity (và các quan hệ) khi bạn chỉ cần vài cột cho danh sách/báo cáo. Với DTO dạng record, kết quả <em>không</em> bị theo dõi bởi persistence context nên rẻ hơn.'),

        h('6. Những thay đổi cần biết khi đọc tài liệu cũ (Hibernate 7)'),
        table(['Cũ (Hibernate 5/6)', 'Hibernate 7'], [
          ['<code>@Where("deleted = false")</code>', '<code>@SQLRestriction("deleted = false")</code>'],
          ['<code>session.save()</code>, <code>update()</code>, <code>delete()</code>', 'Đã gỡ: dùng <code>persist</code>, <code>merge</code>, <code>remove</code> (và qua <code>JpaRepository</code> bạn ít khi chạm tới)'],
          ['<code>@Id</code>/<code>@MapsId</code> quan hệ tự cascade PERSIST', 'Không còn tự cascade; ghi <code>cascade = PERSIST</code> tường minh'],
          ['Persist entity có quan hệ cascade tới instance <em>detached</em>', 'Ném <code>EntityExistsException</code>; dùng <code>merge()</code>/<code>getReference()</code>'],
          ['<code>char</code>/<code>Character</code> → <code>char(1)</code>', 'Ánh xạ sang <code>varchar(1)</code>'],
          ['Native query trả <code>java.sql.Date/Timestamp</code>', 'Trả kiểu <code>java.time</code> mặc định'],
          ['<code>hibernate-jpamodelgen</code>', 'Được thay bằng <code>hibernate-processor</code> (nếu bạn dùng metamodel <code>Entity_</code>)'],
        ]),
        note('Spring Data JPA 4 còn đổi cách thực thi: <strong>derived query nay sinh chuỗi JPQL</strong> thay vì <code>CriteriaQuery</code> (nhanh hơn đáng kể), dùng <code>getSingleResultOrNull()</code> thay vì bắt <code>NoResultException</code>, và hỗ trợ <strong>AOT repositories</strong> (sinh sẵn cài đặt repository lúc build, bật mặc định; tắt bằng <code>spring.aot.repositories.enabled=false</code>). Với người dùng thông thường, mọi thứ vẫn "chỉ chạy"; hãy báo cáo/đọc ghi chú phát hành nếu gặp khác biệt hành vi của truy vấn.'),

        h('7. Open Session in View và cách xem SQL'),
        ul([
          '<code>spring.jpa.open-in-view</code> <strong>mặc định bật</strong> (Boot cảnh báo khi khởi động): giữ EntityManager mở suốt request để lazy loading chạy được cả ở controller/serializer. Tiện nhưng che giấu N+1 và giữ kết nối DB lâu. <strong>Khuyến nghị tắt</strong> (<code>false</code>) và trả DTO từ tầng service trong transaction.',
          'Xem SQL: <code>logging.level.org.hibernate.SQL=DEBUG</code>; xem tham số bind: <code>logging.level.org.hibernate.orm.jdbc.bind=TRACE</code>.',
          'Thống kê: <code>spring.jpa.properties.hibernate.generate_statistics=true</code> (dùng để đếm truy vấn trong test, bài 46).',
        ]),
      ],
      summary: [
        'JPA = đặc tả, Hibernate = cài đặt, Spring Data JPA = repository tự sinh. Boot 4: Hibernate 7 + Jakarta Persistence 3.2.',
        'Entity là class thường (không record), có constructor protected, <code>@Version</code>, equals/hashCode dựa trên id, enum <code>STRING</code>.',
        'Entity managed được dirty checking: sửa trong transaction là tự UPDATE; ngoài transaction là detached.',
        'Query method / <code>@Query</code> / <code>@Modifying</code> / projection / <code>Page</code>-<code>Slice</code>-<code>Window</code>; <code>ddl-auto: validate</code> + Flyway.',
        'Tắt <code>open-in-view</code> và luôn xem SQL được sinh ra.',
      ],
      exercises: [
        { title: 'Kết nối và entity đầu tiên', desc: 'Chạy PostgreSQL bằng Docker (bài 1/26), cấu hình datasource, tạo bảng <code>members</code> bằng SQL, viết entity <code>Member</code> và <code>MemberRepository</code>. Dùng <code>CommandLineRunner</code> lưu 3 hội viên rồi tìm theo email.', hint: 'Khởi động sẽ báo lỗi nếu <code>ddl-auto: validate</code> thấy schema không khớp entity: đọc kỹ thông báo.' },
        { title: 'Dirty checking', desc: 'Viết <code>@Transactional</code> method đổi tên một hội viên mà <em>không</em> gọi <code>save()</code>. Quan sát SQL <code>UPDATE</code> trong log. Sau đó bỏ <code>@Transactional</code> và quan sát khác biệt.', hint: 'Bật <code>org.hibernate.SQL=DEBUG</code>.' },
        { title: 'Query method và @Query', desc: 'Viết 5 query: tìm theo email (không phân biệt hoa thường), đếm theo trạng thái, hội viên tạo trong khoảng thời gian, tìm theo tên hoặc email bằng <code>@Query</code> + phân trang, và <code>@Modifying</code> vô hiệu hoá hội viên cũ.', hint: '<code>clearAutomatically = true</code> để tránh đọc dữ liệu cũ trong persistence context sau khi update hàng loạt.' },
        { title: 'Projection và phân trang', desc: 'Thêm <code>MemberSummary</code> (record) và kiểm tra bằng log SQL rằng chỉ có 2 cột được chọn. So sánh số truy vấn/độ dài SQL giữa <code>Page</code> và <code>Slice</code>.', hint: '<code>Page</code> phát sinh thêm câu <code>select count(*)</code>.' },
      ],
      quiz: [
        { q: 'Trong <code>@Transactional</code>, bạn sửa entity đã load bằng <code>findById</code> mà không gọi <code>save()</code>. Điều gì xảy ra khi commit?', options: ['Không có gì', 'Hibernate phát hiện thay đổi (dirty checking) và sinh UPDATE', 'Ném exception', 'Chỉ cập nhật cache'], answer: 1, explain: 'Entity managed được theo dõi; khi flush/commit Hibernate so sánh với bản chụp và tự UPDATE.' },
        { q: 'Vì sao <code>record</code> không phù hợp làm JPA entity?', options: ['Vì record quá chậm', 'JPA cần constructor không tham số, class không final và khả năng thay đổi/proxy', 'Vì record không có <code>equals</code>', 'Vì record chỉ dùng cho JSON'], answer: 1, explain: 'Entity cần tạo proxy lazy và đổi trạng thái; record là bất biến và final. Dùng record cho DTO/projection.' },
        { q: '<code>ddl-auto: validate</code> làm gì?', options: ['Tạo bảng còn thiếu', 'Xoá và tạo lại schema', 'Chỉ kiểm tra schema khớp entity, sai thì không khởi động', 'Tắt Hibernate'], answer: 2, explain: 'Kết hợp với Flyway: schema do migration quản lý, Hibernate chỉ xác nhận mọi thứ khớp.' },
        { q: 'Khi nào nên dùng <code>Slice</code> thay vì <code>Page</code>?', options: ['Khi cần tổng số trang', 'Khi chỉ cần biết còn trang sau (tải thêm) để tránh truy vấn COUNT đắt', 'Khi dùng projection', 'Không bao giờ'], answer: 1, explain: '<code>Slice</code> không chạy COUNT; nó chỉ lấy thêm một dòng để biết còn dữ liệu hay không.' },
      ],
    },

    /* ───────────────────────── BÀI 40 ───────────────────────── */
    40: {
      time: '130 phút', level: 'Nâng cao',
      goals: [
        'Ánh xạ quan hệ 1-1, N-1, 1-N, N-N đúng phía sở hữu; hiểu cascade và orphanRemoval',
        'Hiểu fetch lazy/eager và giá trị mặc định; tránh LazyInitializationException',
        'Nhận ra, đo và sửa vấn đề N+1 bằng join fetch, EntityGraph, batch fetching, DTO',
        'Biết các cạm bẫy: MultipleBagFetchException, phân trang với fetch join, collection lớn',
      ],
      blocks: [
        h('1. Ánh xạ quan hệ'),
        p('Quan hệ trong database là <strong>khoá ngoại</strong>. Trong JPA, phía chứa cột khoá ngoại là phía <strong>sở hữu</strong> (owning side): phía còn lại (<code>mappedBy</code>) chỉ là cách nhìn ngược.'),
        table(['Quan hệ', 'Annotation', 'Cột khoá ngoại nằm ở'], [
          ['Nhiều-một (phổ biến nhất)', '<code>@ManyToOne</code>', 'Bảng "nhiều" (loans.member_id)'],
          ['Một-nhiều', '<code>@OneToMany(mappedBy = …)</code>', 'Bảng "nhiều" (đã khai ở phía <code>@ManyToOne</code>)'],
          ['Một-một', '<code>@OneToOne</code>', 'Một trong hai bảng'],
          ['Nhiều-nhiều', '<code>@ManyToMany</code> + <code>@JoinTable</code>', 'Bảng trung gian (item_authors)'],
        ]),
        code(J`
@Entity @Table(name = "items")
public class Item {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false) private String title;
    private int loanDays;

    @ManyToMany                                              // mặc định LAZY
    @JoinTable(name = "item_authors",
               joinColumns = @JoinColumn(name = "item_id"),
               inverseJoinColumns = @JoinColumn(name = "author_id"))
    private Set<Author> authors = new LinkedHashSet<>();     // Set tránh MultipleBagFetchException (mục 5)
    …
}

@Entity @Table(name = "loans")
public class Loan {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)     // ← LUÔN đặt LAZY tường minh
    @JoinColumn(name = "member_id")
    private Member member;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "item_id")
    private Item item;

    private LocalDate borrowedOn;
    private LocalDate dueOn;
    private LocalDate returnedOn;                            // null = chưa trả
}
`, { title: 'Quan hệ trong dự án Thư viện' }),
        warn('Giá trị mặc định: <code>@ManyToOne</code> và <code>@OneToOne</code> là <strong>EAGER</strong> (luôn tải ngay); <code>@OneToMany</code> và <code>@ManyToMany</code> là <strong>LAZY</strong>. EAGER mặc định là nguồn gốc của rất nhiều vấn đề hiệu năng: hãy đặt <code>fetch = FetchType.LAZY</code> cho mọi <code>@ManyToOne</code>/<code>@OneToOne</code> và chủ động tải thứ cần (mục 3–4).'),
        h3('Quan hệ hai chiều: giữ hai phía đồng bộ'),
        code(J`
@Entity @Table(name = "orders")
public class Order {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderLine> lines = new ArrayList<>();

    public void addLine(OrderLine line) {          // method tiện ích giữ cả hai phía nhất quán
        lines.add(line);
        line.setOrder(this);
    }
    public void removeLine(OrderLine line) {
        lines.remove(line);
        line.setOrder(null);
    }
}

@Entity @Table(name = "order_lines")
public class OrderLine {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id")
    private Order order;                           // phía SỞ HỮU (có cột khoá ngoại)
    …
}
`, { title: 'Aggregate: Order và các dòng hàng' }),
        table(['Tuỳ chọn', 'Ý nghĩa', 'Khi nào dùng'], [
          ['<code>cascade = ALL / PERSIST / REMOVE</code>', 'Thao tác trên cha lan xuống con', 'Con <strong>thuộc sở hữu</strong> của cha, vòng đời gắn nhau (Order → OrderLine)'],
          ['<code>orphanRemoval = true</code>', 'Gỡ con khỏi collection thì xoá con khỏi DB', 'Cùng điều kiện trên'],
          ['<em>(không cascade)</em>', 'Mỗi entity có vòng đời riêng', 'Member ⇄ Loan, Item ⇄ Author: <strong>đừng</strong> cascade xoá!'],
        ]),
        warn('<code>cascade = REMOVE</code> trên <code>@ManyToMany</code> hoặc trên quan hệ trỏ tới entity <em>dùng chung</em> sẽ xoá dữ liệu của người khác (xoá một Item kéo theo xoá Author đang gắn với sách khác). Chỉ cascade trong quan hệ <strong>aggregate</strong> mà cha thật sự sở hữu con.'),
        tip('Không nên mô hình hoá mọi quan hệ ở cả hai chiều. Hãy thêm <code>@OneToMany</code> trên <code>Member</code> (<code>loans</code>) chỉ khi bạn thật sự cần duyệt từ Member sang Loan; thường truy vấn <code>loanRepository.findByMember…</code> rõ ràng và an toàn hơn (không vô tình tải collection khổng lồ).'),
        note('Với quan hệ N-N mà bảng trung gian có thêm cột (ngày thêm, thứ tự, vai trò…), hãy mô hình hoá bảng đó thành <strong>entity riêng</strong> (như <code>Loan</code> nối Member và Item) thay vì <code>@ManyToMany</code>. Hibernate 7 cũng không còn tự cascade <code>PERSIST</code> trên <code>@Id</code>/<code>@MapsId</code> là quan hệ: hãy ghi cascade tường minh nếu cần.'),

        h('2. Lazy loading và LazyInitializationException'),
        p('<strong>LAZY</strong> nghĩa là Hibernate trả về một <em>proxy</em> rỗng và chỉ chạy truy vấn khi bạn thật sự dùng dữ liệu. Nó chỉ làm được khi còn <strong>persistence context</strong> (tức còn trong transaction):'),
        code(J`
Loan loan = loanRepository.findById(id).orElseThrow();   // transaction đã đóng khi method repository kết thúc
String name = loan.getMember().getName();                // LazyInitializationException: could not initialize proxy - no Session
`),
        table(['Cách xử lý', 'Đánh giá'], [
          ['Bật <code>open-in-view</code>', 'Giấu lỗi thay vì giải quyết; giữ kết nối DB suốt request. <strong>Tránh.</strong>'],
          ['Đổi quan hệ thành EAGER', 'Làm mọi truy vấn đều nặng. <strong>Tránh.</strong>'],
          ['Đặt <code>@Transactional</code> ở service và <strong>trả DTO</strong> (đã đọc xong mọi thứ bên trong)', '<strong>Khuyến nghị.</strong> Giữ ranh giới rõ ràng.'],
          ['Tải thứ cần bằng <code>join fetch</code> / <code>@EntityGraph</code> / projection', '<strong>Khuyến nghị</strong> cho từng use case.'],
        ]),
        code(J`
@Transactional(readOnly = true)
public LoanResponse get(UUID id) {
    Loan loan = loanRepository.findWithDetailsById(id).orElseThrow(() -> new LoanNotFoundException(id));
    return new LoanResponse(loan.getId(), loan.getMember().getName(), loan.getItem().getTitle(), loan.getDueOn());
}   // trả DTO: entity không "lọt" ra ngoài transaction
`),

        h('3. Vấn đề N+1'),
        p('Kịch bản kinh điển: lấy 100 khoản mượn chưa trả rồi in tên hội viên và tên tài liệu của từng khoản.'),
        code(J`
List<Loan> loans = loanRepository.findByReturnedOnIsNull();            // 1 truy vấn → 100 Loan
for (Loan l : loans) {
    log.info("{} mượn {}", l.getMember().getName(), l.getItem().getTitle());
}
`),
        code(J`
select … from loans where returned_on is null                    -- 1  (lấy 100 loan)
select … from members where id = ?                                -- ┐
select … from items   where id = ?                                -- │ lặp lại cho TỪNG loan
select … from members where id = ?                                -- │ → 1 + 100 + 100 = 201 truy vấn!
select … from items   where id = ?                                -- ┘
…
`, { lang: 'sql', title: 'Log SQL: 1 + N + N truy vấn' }),
        note('N+1 <strong>không gây lỗi</strong>: chương trình đúng, chỉ chậm dần khi dữ liệu lớn lên, và thường chỉ lộ ra ở production. Đó là lý do bạn phải <strong>xem log SQL</strong> và <strong>đếm truy vấn trong test</strong> (bài 46).'),
        h3('Cách 1: join fetch (JPQL)'),
        code(J`
@Query("""
       select l from Loan l
       join fetch l.member
       join fetch l.item
       where l.returnedOn is null
       """)
List<Loan> findOpenWithDetails();                  // đúng 1 truy vấn, có JOIN
`),
        h3('Cách 2: @EntityGraph — khai báo thứ cần tải'),
        code(J`
@EntityGraph(attributePaths = {"member", "item"})
List<Loan> findByReturnedOnIsNull();               // vẫn dùng query method, thêm graph

@EntityGraph(attributePaths = {"member", "item", "item.authors"})
Optional<Loan> findWithDetailsById(UUID id);
`),
        h3('Cách 3: batch fetching — gom nhiều lần tải lazy thành ít truy vấn'),
        code(J`
spring:
  jpa:
    properties:
      hibernate:
        default_batch_fetch_size: 50               # tải 50 proxy cùng loại bằng một câu "where id in (…)"
`, { lang: 'yaml' }),
        p('Với 100 loan: thay vì 200 truy vấn lazy, còn khoảng 1 + 2 + 2 = 5. Không hoàn hảo như <code>join fetch</code> nhưng là lưới an toàn rẻ tiền và không đụng tới code.'),
        h3('Cách 4: DTO / projection — cách tốt nhất cho danh sách và báo cáo'),
        code(J`
public record OpenLoanRow(UUID id, String memberName, String itemTitle, LocalDate dueOn) { }

@Query("""
       select new com.example.library.loan.OpenLoanRow(l.id, m.name, i.title, l.dueOn)
       from Loan l join l.member m join l.item i
       where l.returnedOn is null
       """)
List<OpenLoanRow> findOpenRows();                  // 1 truy vấn, chỉ 4 cột, không có entity nào được quản lý
`),
        table(['Cách', 'Ưu', 'Nhược'], [
          ['<code>join fetch</code> / <code>@EntityGraph</code>', 'Trả entity đầy đủ, 1 truy vấn', 'Mỗi use case một truy vấn; xem cạm bẫy ở mục 4'],
          ['Batch fetching', 'Cấu hình một lần, không đổi code', 'Vẫn nhiều truy vấn hơn mức tối thiểu'],
          ['<strong>DTO / projection</strong>', 'Nhẹ nhất, đúng cột cần, không lazy', 'Chỉ đọc; phải viết DTO/query'],
        ]),

        h('4. Cạm bẫy khi fetch'),
        ul([
          '<strong>Phân trang + fetch join collection:</strong> <code>join fetch</code> một <em>collection</em> (OneToMany/ManyToMany) kèm <code>Pageable</code> khiến Hibernate tải <em>toàn bộ</em> kết quả vào bộ nhớ rồi mới cắt trang (cảnh báo HHH000104 trong log). Giải pháp: phân trang trên id trước, rồi tải chi tiết bằng truy vấn thứ hai; hoặc dùng batch fetching/DTO.',
          '<strong><code>MultipleBagFetchException</code>:</strong> không thể <code>join fetch</code> hai <code>List</code> (bag) cùng lúc. Dùng <code>Set</code> cho quan hệ nhiều, hoặc tải từng collection bằng truy vấn riêng.',
          '<strong>Tích Descartes:</strong> fetch nhiều collection song song nhân số dòng kết quả (3 tác giả × 5 thể loại = 15 dòng cho mỗi sách). Tải riêng thay vì cùng một truy vấn.',
          '<strong>Collection khổng lồ:</strong> <code>member.getLoans()</code> của người mượn 10.000 lần sẽ tải hết. Đừng ánh xạ collection không bị chặn; truy vấn có phân trang.',
          '<strong><code>getReferenceById(id)</code></strong> trả về proxy mà không truy vấn: hữu ích để gán khoá ngoại (<code>loan.setMember(members.getReferenceById(id))</code>) mà không cần đọc cả entity.',
          '<strong><code>toString()</code>, <code>equals</code>, JSON serializer</strong> chạm vào quan hệ lazy sẽ vô tình kích hoạt tải. Không đặt quan hệ vào <code>toString</code>; và không serialize entity ra JSON (dùng DTO, bài 33).',
        ]),
        tip('Quy tắc thực dụng: <strong>để mặc định LAZY, và với mỗi use case, quyết định tường minh thứ cần tải</strong> (graph, join fetch hoặc DTO). Sau khi viết, <em>xem log SQL</em>: nếu thấy câu truy vấn giống nhau lặp lại, bạn có N+1.'),
      ],
      summary: [
        'Phía có cột khoá ngoại là phía sở hữu; <code>mappedBy</code> là phía ngược. Giữ hai chiều đồng bộ bằng method tiện ích.',
        'Cascade/orphanRemoval chỉ trong aggregate do cha sở hữu; không cascade REMOVE trên dữ liệu dùng chung.',
        'Đặt mọi <code>@ManyToOne</code>/<code>@OneToOne</code> là LAZY; trả DTO trong transaction; tắt open-in-view.',
        'N+1: phát hiện qua log SQL; sửa bằng <code>join fetch</code>, <code>@EntityGraph</code>, batch fetching, hoặc tốt nhất là DTO.',
        'Cẩn thận phân trang với fetch join collection, <code>MultipleBagFetchException</code>, collection lớn.',
      ],
      exercises: [
        { title: 'Mô hình hoá Thư viện', desc: 'Viết entity <code>Item</code>, <code>Author</code>, <code>Member</code>, <code>Loan</code> với đúng loại quan hệ (N-N Item–Author, N-1 Loan→Member và Loan→Item). Mọi <code>@ManyToOne</code> đặt LAZY. Kiểm tra bằng <code>ddl-auto: validate</code> với schema ở bài 42.', hint: 'Phía sở hữu của quan hệ N-N là nơi khai <code>@JoinTable</code>.' },
        { title: 'Tái hiện N+1', desc: 'Tạo 50 loan chưa trả, gọi <code>findByReturnedOnIsNull()</code> và in tên hội viên + tài liệu. Đếm câu SQL trong log. Sau đó sửa bằng <code>@EntityGraph</code> và đếm lại.', hint: 'Ước tính: 1 + 50 + 50 = 101 so với 1.' },
        { title: 'Bốn cách sửa', desc: 'Với cùng kịch bản, thử lần lượt: <code>join fetch</code>, <code>@EntityGraph</code>, <code>default_batch_fetch_size=50</code>, DTO projection. Lập bảng số truy vấn và độ dài SQL của từng cách.', hint: 'DTO thường có SQL ngắn nhất vì chỉ chọn 4 cột.' },
        { title: 'LazyInitializationException', desc: 'Cố tình trả entity <code>Loan</code> từ controller với <code>open-in-view: false</code> và quan sát lỗi. Sửa đúng cách bằng cách trả <code>LoanResponse</code> được dựng trong <code>@Transactional(readOnly = true)</code>.', hint: 'Đừng sửa bằng cách bật open-in-view hay đổi thành EAGER.' },
      ],
      quiz: [
        { q: 'Giá trị mặc định của <code>fetch</code> cho <code>@ManyToOne</code> là gì và nên làm gì?', options: ['LAZY, giữ nguyên', 'EAGER; nên đặt LAZY tường minh và chủ động tải thứ cần', 'Không tải', 'Tuỳ database'], answer: 1, explain: '<code>@ManyToOne</code>/<code>@OneToOne</code> mặc định EAGER, dễ gây truy vấn thừa. Đặt LAZY rồi quyết định theo từng use case.' },
        { q: 'Dấu hiệu rõ nhất của vấn đề N+1 trong log SQL?', options: ['Có một câu SELECT', 'Cùng một câu truy vấn (khác tham số) lặp lại nhiều lần', 'Có câu UPDATE', 'Có câu COUNT'], answer: 1, explain: 'Một truy vấn lấy danh sách rồi N truy vấn lẻ để lấy quan hệ cho từng phần tử.' },
        { q: 'Vì sao không nên dùng <code>cascade = REMOVE</code> cho <code>@ManyToMany</code> giữa Item và Author?', options: ['Chạy chậm', 'Xoá một Item sẽ xoá cả Author đang được các sách khác dùng chung', 'JPA cấm', 'Không có tác dụng'], answer: 1, explain: 'Cascade chỉ phù hợp khi con thuộc sở hữu của cha và không được chia sẻ.' },
        { q: 'Cách giải quyết <code>LazyInitializationException</code> được khuyến nghị?', options: ['Bật open-in-view', 'Đổi mọi quan hệ sang EAGER', 'Đọc đủ dữ liệu trong transaction ở service và trả DTO', 'Bắt exception rồi bỏ qua'], answer: 2, explain: 'Giữ ranh giới transaction rõ ràng, tải đúng thứ cần và đóng gói thành DTO.' },
      ],
    },

    /* ───────────────────────── BÀI 41 ───────────────────────── */
    41: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Hiểu @Transactional hoạt động qua proxy và ranh giới transaction nên đặt ở đâu',
        'Nắm quy tắc rollback, readOnly, propagation, isolation, timeout',
        'Tránh các bẫy: self-invocation, method private, checked exception, transaction quá dài',
        'Xử lý đồng thời: khoá lạc quan (@Version), khoá bi quan, ràng buộc DB; ánh xạ lỗi sang 409',
        'Dùng sự kiện sau commit và TransactionTemplate đúng chỗ',
      ],
      blocks: [
        h('1. @Transactional làm gì?'),
        p('Bài 26 bạn đã viết transaction thủ công bằng JDBC (<code>setAutoCommit(false)</code>, <code>commit</code>, <code>rollback</code>). <code>@Transactional</code> làm điều đó tự động bằng <strong>proxy</strong> (bài 22): nó bọc quanh bean của bạn.'),
        code(J`
Controller ─► [PROXY của LoanService]            LoanService thật
                 1. mở transaction (lấy connection, tắt autocommit)
                 2. gọi ─────────────────────────► borrow(...)
                                                    … repository.save …
                 3a. return bình thường   → COMMIT
                 3b. ném RuntimeException → ROLLBACK
`, { lang: 'text' }),
        code(J`
@Service
class LoanService {
    private final LoanRepository loans;
    private final ItemRepository items;
    …

    @Transactional                                   // mọi thứ trong method là MỘT transaction
    public LoanResponse borrow(UUID memberId, UUID itemId) {
        Member member = members.findById(memberId).orElseThrow(…);
        Item item = items.findById(itemId).orElseThrow(…);
        if (loans.countByMemberAndReturnedOnIsNull(member) >= props.loan().maxItems()) {
            throw new LoanLimitExceededException(member.getId());          // → ROLLBACK
        }
        Loan loan = loans.save(new Loan(member, item, today, today.plusDays(item.getLoanDays())));
        return LoanResponse.from(loan);
    }
}
`),
        ul([
          'Transaction gắn với <strong>luồng hiện tại</strong> (connection được giữ trong ThreadLocal) và hoạt động bình thường với virtual thread.',
          '<strong>Đặt <code>@Transactional</code> ở tầng service</strong>, ở method thể hiện một <em>đơn vị công việc nghiệp vụ</em>. Không đặt ở controller (lẫn lộn HTTP) hay repository (quá nhỏ: mỗi lời gọi một transaction riêng).',
          '<code>JpaRepository</code> đã có transaction riêng cho từng method; khi service đã có <code>@Transactional</code>, các lời gọi repository tham gia vào <em>cùng</em> transaction đó.',
        ]),

        h('2. Thuộc tính quan trọng'),
        table(['Thuộc tính', 'Ý nghĩa'], [
          ['<code>readOnly = true</code>', 'Gợi ý chỉ đọc: Hibernate bỏ dirty checking, một số driver/DB tối ưu hơn. Dùng cho mọi method chỉ truy vấn.'],
          ['<code>rollbackFor = Exception.class</code>', 'Mặc định chỉ rollback với <code>RuntimeException</code> và <code>Error</code>. Muốn rollback cả checked exception thì khai báo.'],
          ['<code>noRollbackFor</code>', 'Exception cụ thể không gây rollback'],
          ['<code>timeout = 5</code> (giây)', 'Quá thời gian thì rollback; tránh transaction treo'],
          ['<code>propagation</code>', 'Cách tham gia/tạo transaction (mục 3)'],
          ['<code>isolation</code>', 'Mức cô lập (mục 4)'],
        ]),
        warn('<strong>Checked exception không rollback theo mặc định!</strong> Nếu method ném <code>IOException</code> (checked) sau khi đã ghi DB, dữ liệu vẫn được <em>commit</em>. Ưu tiên exception nghiệp vụ dạng unchecked (bài 11, 34), hoặc thêm <code>rollbackFor</code>.'),

        h('3. Propagation'),
        p('Điều gì xảy ra khi method <code>@Transactional</code> A gọi method <code>@Transactional</code> B (ở bean khác)?'),
        table(['Propagation', 'Hành vi', 'Dùng khi'], [
          ['<code>REQUIRED</code> (mặc định)', 'Tham gia transaction đang có; chưa có thì tạo mới', 'Hầu hết mọi trường hợp'],
          ['<code>REQUIRES_NEW</code>', 'Luôn tạo transaction <strong>mới</strong>, tạm dừng transaction cũ', 'Ghi nhật ký/kiểm toán phải commit dù transaction chính rollback'],
          ['<code>NESTED</code>', 'Savepoint trong transaction hiện tại (cần hỗ trợ của driver/transaction manager)', 'Thử một bước và quay về savepoint nếu lỗi'],
          ['<code>SUPPORTS</code>', 'Dùng transaction nếu có, không thì chạy không transaction', 'Hiếm'],
          ['<code>MANDATORY</code>', 'Bắt buộc phải có transaction, không thì ném lỗi', 'Method chỉ được gọi từ trong transaction'],
          ['<code>NOT_SUPPORTED</code>, <code>NEVER</code>', 'Chạy ngoài transaction / cấm có transaction', 'Rất hiếm'],
        ]),
        code(J`
@Service
class AuditService {
    @Transactional(propagation = Propagation.REQUIRES_NEW)    // commit riêng, độc lập với transaction gọi nó
    public void record(String event) { auditRepo.save(new AuditEntry(event)); }
}

// LoanService.borrow(): nếu sau đó ném lỗi và rollback, bản ghi audit "thử mượn thất bại" VẪN còn
`),
        warn('Với <code>REQUIRED</code> (mặc định), nếu method lồng bên trong ném <code>RuntimeException</code> thì transaction chung bị đánh dấu <em>rollback-only</em>; dù bên ngoài bắt exception đó, lúc commit vẫn nhận <code>UnexpectedRollbackException</code>. Nếu cần "thử và bỏ qua lỗi", dùng <code>REQUIRES_NEW</code> hoặc <code>NESTED</code> cho phần có thể thất bại.'),

        h('4. Isolation và đồng thời'),
        p('Bài 26 đã giới thiệu các mức cô lập. Mặc định (<code>DEFAULT</code>) dùng mặc định của database (PostgreSQL: <code>READ COMMITTED</code>). Với ứng dụng thường, thay vì nâng mức cô lập toàn cục, hãy xử lý đồng thời tại <strong>đúng chỗ cần</strong>:'),
        h3('Vấn đề: lost update'),
        code(J`
Giao dịch A: đọc Item (version 5, available = true)
Giao dịch B: đọc Item (version 5, available = true)
A: ghi available = false  → UPDATE … WHERE id = ? AND version = 5   → version thành 6   ✔
B: ghi available = false  → UPDATE … WHERE id = ? AND version = 5   → 0 dòng bị ảnh hưởng ✘
                            → ném ObjectOptimisticLockingFailureException
`, { lang: 'text', title: 'Khoá lạc quan với @Version' }),
        table(['Chiến lược', 'Cách làm', 'Khi nào'], [
          ['<strong>Khoá lạc quan</strong>', '<code>@Version</code> trên entity: UPDATE kèm điều kiện version; xung đột → exception, người gọi thử lại/báo 409', 'Xung đột hiếm; không giữ khoá khi người dùng đang chỉnh sửa (form web). <strong>Mặc định nên chọn</strong>'],
          ['<strong>Khoá bi quan</strong>', '<code>@Lock(LockModeType.PESSIMISTIC_WRITE)</code> trên query → <code>SELECT … FOR UPDATE</code>', 'Xung đột thường xuyên, tranh chấp cao (trừ tồn kho)'],
          ['<strong>Ràng buộc database</strong>', '<code>UNIQUE</code>, partial unique index, <code>CHECK</code>', '<strong>Luôn có</strong> cho quy tắc toàn vẹn; mạnh nhất vì không thể bị bỏ qua'],
        ]),
        code(J`
// Khoá bi quan: ngăn hai người cùng mượn một cuốn sách
public interface ItemRepository extends JpaRepository<Item, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))   // chờ tối đa 3s
    @Query("select i from Item i where i.id = :id")
    Optional<Item> findByIdForUpdate(@Param("id") UUID id);
}
`),
        h3('Quy tắc "mỗi tài liệu chỉ có một khoản mượn đang mở": để database bảo vệ'),
        code(J`
-- Flyway migration (bài 42)
CREATE UNIQUE INDEX uq_open_loan_per_item ON loans (item_id) WHERE returned_on IS NULL;
`, { lang: 'sql' }),
        code(J`
@Transactional
public LoanResponse borrow(UUID memberId, UUID itemId) {
    …
    try {
        Loan loan = loans.saveAndFlush(new Loan(member, item, …));      // flush để lỗi ràng buộc xuất hiện NGAY tại đây
        return LoanResponse.from(loan);
    } catch (DataIntegrityViolationException ex) {                       // Spring dịch lỗi vi phạm ràng buộc của DB
        throw new ItemUnavailableException(itemId);                      // → 409 (bài 34)
    }
}
`),
        note('Hai request cùng mượn một tài liệu: cả hai có thể vượt qua kiểm tra <code>if (item đang rảnh)</code> trong code, nhưng <strong>chỉ một</strong> INSERT thành công; INSERT còn lại bị partial unique index từ chối. Đây là lý do bài 26 nói ràng buộc DB là "lớp bảo vệ cuối cùng". <code>saveAndFlush</code> đẩy INSERT xuống ngay để bắt lỗi trong <code>try/catch</code> thay vì lúc commit.'),
        code(J`
// Ánh xạ lỗi đồng thời sang HTTP trong ApiExceptionHandler (bài 34)
@ExceptionHandler(ObjectOptimisticLockingFailureException.class)
ProblemDetail optimisticLock(ObjectOptimisticLockingFailureException ex) {
    var pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "Dữ liệu đã bị người khác thay đổi, hãy tải lại và thử lại");
    pd.setTitle("Xung đột phiên bản");
    return pd;
}
`),
        tip('Spring Framework 7 đưa <code>@Retryable</code> vào core (bài 52). Với xung đột khoá lạc quan do thao tác ngắn và an toàn để lặp lại, thử lại tự động 1–3 lần là hợp lý. <strong>Mỗi lần thử phải là một transaction mới</strong>: đặt retry bên ngoài method <code>@Transactional</code>.'),

        h('5. Cạm bẫy phổ biến'),
        ul([
          '<strong>Self-invocation</strong> (bài 22): <code>this.other()</code> trong cùng bean bỏ qua proxy nên <code>@Transactional</code> của <code>other()</code> không có tác dụng. Tách ra bean khác, hoặc để method ngoài cùng là method có <code>@Transactional</code>.',
          '<strong>Method <code>private</code>/<code>final</code>/<code>static</code></strong> hoặc bean không do Spring tạo: proxy không chặn được nên annotation vô hiệu. Dùng method <code>public</code> của bean Spring.',
          '<strong>Transaction quá dài:</strong> giữ kết nối DB và khoá suốt thời gian đó. <em>Đừng</em> gọi HTTP/API ngoài, gửi email, hay chờ đợi người dùng bên trong transaction. Làm việc DB, commit, rồi gọi bên ngoài (hoặc dùng sự kiện sau commit, bên dưới).',
          '<strong>Exception bị nuốt:</strong> <code>try/catch</code> bắt <code>RuntimeException</code> rồi không ném lại sẽ khiến transaction <em>commit</em> dù có lỗi (trừ trường hợp rollback-only đã đặt).',
          '<strong><code>readOnly = true</code></strong> trên method có ghi: có thể bị bỏ qua hoặc lỗi tuỳ cấu hình. Dùng đúng nghĩa của nó.',
          '<strong>Truy cập lazy sau transaction</strong> (bài 40) và <strong>test với <code>@Transactional</code></strong> che giấu lỗi commit (bài 46).',
        ]),
        code(J`
// Self-invocation: transaction của saveAll() KHÔNG có hiệu lực khi gọi từ import()
@Service
class ImportService {
    public void importAll(List<Row> rows) {
        for (Row r : rows) this.saveOne(r);          // gọi nội bộ → không qua proxy
    }
    @Transactional
    public void saveOne(Row r) { … }
}
// Sửa: tách saveOne sang bean RowSaver và tiêm vào ImportService
`),

        h('6. Sự kiện sau commit và TransactionTemplate'),
        code(J`
@Service
class LoanService {
    private final ApplicationEventPublisher events;
    …
    @Transactional
    public LoanResponse borrow(...) {
        …
        events.publishEvent(new LoanCreated(loan.getId(), memberId));     // chỉ "phát" trong transaction
        return …;
    }
}

@Component
class LoanNotifications {
    // Chạy SAU KHI commit thành công: không gửi mail cho khoản mượn đã bị rollback
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(LoanCreated e) { emailService.sendLoanConfirmation(e.loanId()); }
}
`),
        code(J`
// Khi cần điều khiển transaction bằng code (một phần của method, hoặc ngoài bean Spring)
@Service
class BatchImporter {
    private final TransactionTemplate tx;
    BatchImporter(PlatformTransactionManager tm) { this.tx = new TransactionTemplate(tm); }

    void importChunk(List<Row> chunk) {
        tx.executeWithoutResult(status -> chunk.forEach(this::save));      // mỗi lô một transaction ngắn
    }
}
`),
        tip('Với import lớn, chia thành <strong>lô nhỏ</strong> (vài trăm bản ghi mỗi transaction) thay vì một transaction khổng lồ: tránh khoá lâu, tránh phình bộ nhớ persistence context (gọi <code>flush()</code> + <code>clear()</code> theo lô).'),
      ],
      summary: [
        '<code>@Transactional</code> hoạt động qua proxy; đặt ở method service thể hiện một đơn vị công việc.',
        'Mặc định chỉ rollback với unchecked exception; dùng <code>readOnly = true</code> cho truy vấn.',
        '<code>REQUIRED</code> mặc định; <code>REQUIRES_NEW</code> cho việc phải commit độc lập; hiểu rollback-only.',
        'Đồng thời: <code>@Version</code> (lạc quan) làm mặc định, khoá bi quan khi cần, và <strong>ràng buộc DB</strong> cho quy tắc toàn vẹn; ánh xạ lỗi sang 409.',
        'Tránh self-invocation, method private, transaction dài, gọi bên ngoài trong transaction; dùng <code>@TransactionalEventListener(AFTER_COMMIT)</code>.',
      ],
      exercises: [
        { title: 'Rollback hay không?', desc: 'Viết 3 method <code>@Transactional</code> ghi một dòng rồi ném lần lượt: <code>RuntimeException</code>, một checked exception, và checked exception kèm <code>rollbackFor</code>. Kiểm tra bằng DB dòng nào còn lại. Giải thích kết quả.', hint: 'Đây là câu hỏi phỏng vấn kinh điển: checked exception không rollback mặc định.' },
        { title: 'Self-invocation', desc: 'Tái hiện đoạn <code>ImportService</code> ở trên: chứng minh <code>saveOne</code> không chạy trong transaction riêng (log <code>TransactionSynchronizationManager.isActualTransactionActive()</code>). Sửa bằng cách tách bean.', hint: 'Đặt log trong <code>saveOne</code> để so sánh trước và sau khi sửa.' },
        { title: 'Hai người mượn cùng một cuốn', desc: 'Với partial unique index và <code>saveAndFlush</code>, viết test chạy 20 luồng (virtual thread, bài 19) cùng mượn một tài liệu. Chứng minh đúng 1 thành công và 19 nhận <code>ItemUnavailableException</code> (409).', hint: 'Dùng <code>CountDownLatch</code> để các luồng xuất phát cùng lúc.' },
        { title: 'Khoá lạc quan', desc: 'Thêm <code>@Version</code> cho <code>Item</code>. Mô phỏng hai transaction cùng sửa tiêu đề một cuốn sách và quan sát <code>ObjectOptimisticLockingFailureException</code>; ánh xạ sang 409 Problem Details.', hint: 'Dùng <code>TransactionTemplate</code> với hai transaction xen kẽ trong cùng test.' },
      ],
      quiz: [
        { q: 'Method <code>@Transactional</code> ném <code>IOException</code> (checked) sau khi đã ghi DB. Mặc định điều gì xảy ra?', options: ['Rollback', 'Commit (checked exception không gây rollback mặc định)', 'Không ghi gì', 'Lỗi biên dịch'], answer: 1, explain: 'Chỉ <code>RuntimeException</code> và <code>Error</code> gây rollback mặc định; dùng <code>rollbackFor</code> nếu muốn khác.' },
        { q: 'Vì sao <code>this.saveOne()</code> với <code>@Transactional</code> trong cùng class không có transaction riêng?', options: ['Vì saveOne là public', 'Vì lời gọi nội bộ không đi qua proxy của Spring', 'Vì thiếu readOnly', 'Vì Hibernate cấm'], answer: 1, explain: 'Proxy chỉ chặn lời gọi từ bên ngoài bean (bài 22).' },
        { q: 'Cách bảo vệ mạnh nhất cho quy tắc "mỗi sách chỉ một khoản mượn đang mở" dưới tải đồng thời?', options: ['Kiểm tra bằng <code>if</code> trong service', 'Ràng buộc DB (partial unique index) và bắt <code>DataIntegrityViolationException</code>', 'Dùng biến static', 'Tăng isolation lên SERIALIZABLE mọi nơi'], answer: 1, explain: 'Kiểm tra trong code có thể bị hai request vượt qua cùng lúc; ràng buộc DB thì không thể bị qua mặt.' },
        { q: '<code>@TransactionalEventListener(phase = AFTER_COMMIT)</code> để làm gì?', options: ['Chạy trước khi commit', 'Chạy sau khi transaction commit thành công, ví dụ gửi email xác nhận', 'Rollback transaction', 'Mở transaction mới'], answer: 1, explain: 'Tránh gửi thông báo cho giao dịch cuối cùng bị rollback.' },
      ],
    },

    /* ───────────────────────── BÀI 42 ───────────────────────── */
    42: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Hiểu vì sao schema phải được quản lý bằng migration có phiên bản thay vì ddl-auto',
        'Cấu hình Flyway với Spring Boot 4 (starter riêng) và viết migration đúng quy ước',
        'Nắm các quy tắc không được phá: không sửa migration đã áp dụng, checksum, forward-only',
        'Thiết kế migration an toàn khi triển khai không gián đoạn (expand/contract)',
        'So sánh Flyway và Liquibase',
      ],
      blocks: [
        h('1. Vì sao cần migration?'),
        p('Code của bạn có phiên bản (Git). Cơ sở dữ liệu cũng phải có phiên bản, nếu không: máy bạn, máy đồng nghiệp, môi trường test và production mỗi nơi một schema và không ai biết nơi nào đúng. Công cụ <strong>migration</strong> áp dụng các file thay đổi <em>theo thứ tự, đúng một lần</em> cho mỗi database, và ghi lại những gì đã chạy.'),
        code(J`
V1__init.sql  ──► V2__add_isbn.sql  ──► V3__unique_open_loan.sql  ──► …
   │                  │                        │
   └── bảng flyway_schema_history ghi lại: version, mô tả, checksum, thời điểm, thành công/thất bại
`, { lang: 'text' }),
        table(['', '<code>ddl-auto: update</code>', 'Migration (Flyway/Liquibase)'],  [
          ['Lịch sử thay đổi', 'Không', 'Có, nằm trong Git và trong database'],
          ['Đổi tên/xoá cột, đổi kiểu', 'Không làm được hoặc làm sai', 'Làm được, có kiểm soát'],
          ['Dữ liệu (backfill, chuyển đổi)', 'Không', 'Có (SQL hoặc code)'],
          ['Tái lập môi trường', 'Không bảo đảm', 'Áp dụng toàn bộ từ đầu → schema giống hệt'],
          ['Review trong PR', 'Không', 'Có: ai cũng đọc được câu SQL sắp chạy'],
        ]),

        h('2. Cấu hình Flyway với Spring Boot 4'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-flyway</artifactId>        <!-- Boot 4: BẮT BUỘC dùng starter, không chỉ thư viện flyway-core -->
</dependency>
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-database-postgresql</artifactId>        <!-- Flyway tách hỗ trợ từng DB; thêm nếu báo thiếu module PostgreSQL -->
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-flyway-test</artifactId>   <!-- nếu bạn test migration -->
  <scope>test</scope>
</dependency>
`, { lang: 'xml' }),
        note('Ở Boot 4, nếu bạn chỉ khai báo thư viện <code>flyway-core</code> như trước thì <strong>Flyway sẽ không tự chạy</strong>: phải dùng <code>spring-boot-starter-flyway</code> (tương tự <code>spring-boot-starter-liquibase</code>). Đây là hệ quả của việc module hoá auto-configuration (bài 31). Nếu Flyway báo không hỗ trợ PostgreSQL, hãy thêm module <code>flyway-database-postgresql</code> như trên.'),
        code(J`
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration         # mặc định
  jpa:
    hibernate:
      ddl-auto: validate                       # Hibernate chỉ kiểm tra; Flyway mới là người sửa schema
`, { lang: 'yaml' }),
        p('Khi ứng dụng khởi động, Flyway chạy <strong>trước</strong> JPA: áp dụng các migration còn thiếu rồi mới để Hibernate <code>validate</code>.'),

        h('3. Viết migration'),
        code(J`
src/main/resources/db/migration/
├── V1__init_schema.sql
├── V2__add_item_isbn.sql
├── V3__unique_open_loan_per_item.sql
└── R__report_views.sql                       # R = repeatable: chạy lại khi nội dung (checksum) đổi
`, { lang: 'text' }),
        p('Quy ước tên: <code>V</code> + <strong>phiên bản</strong> + <strong>hai dấu gạch dưới</strong> + mô tả: <code>V1__init_schema.sql</code>, <code>V2.1__add_index.sql</code>. Phiên bản được so sánh <em>theo số</em> (V10 sau V2), không theo chữ.'),
        code(J`
-- V1__init_schema.sql
CREATE TABLE members (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email       VARCHAR(255) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    status      VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version     BIGINT       NOT NULL DEFAULT 0
);

CREATE TABLE authors (
    id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  VARCHAR(200) NOT NULL
);

CREATE TABLE items (
    id         UUID PRIMARY KEY,
    title      VARCHAR(200) NOT NULL,
    loan_days  INT NOT NULL CHECK (loan_days BETWEEN 1 AND 90),
    version    BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE item_authors (
    item_id    UUID   NOT NULL REFERENCES items(id)   ON DELETE CASCADE,
    author_id  BIGINT NOT NULL REFERENCES authors(id),
    PRIMARY KEY (item_id, author_id)
);

CREATE TABLE loans (
    id           UUID PRIMARY KEY,
    member_id    BIGINT NOT NULL REFERENCES members(id),
    item_id      UUID   NOT NULL REFERENCES items(id),
    borrowed_on  DATE   NOT NULL,
    due_on       DATE   NOT NULL,
    returned_on  DATE
);

CREATE INDEX idx_loans_member ON loans (member_id);          -- khoá ngoại: PostgreSQL không tự tạo index (bài 26)
CREATE INDEX idx_loans_item   ON loans (item_id);
`, { lang: 'sql' }),
        code(J`
-- V2__add_item_isbn.sql
ALTER TABLE items ADD COLUMN isbn VARCHAR(20);
CREATE UNIQUE INDEX uq_items_isbn ON items (isbn) WHERE isbn IS NOT NULL;
`, { lang: 'sql' }),
        code(J`
-- V3__unique_open_loan_per_item.sql
CREATE UNIQUE INDEX uq_open_loan_per_item ON loans (item_id) WHERE returned_on IS NULL;
`, { lang: 'sql' }),

        h('4. Những quy tắc không được phá'),
        warn('<strong>Không bao giờ sửa file migration đã được áp dụng ở bất kỳ môi trường nào.</strong> Flyway lưu <em>checksum</em> của mỗi file; sửa file làm checksum lệch và lần khởi động sau bị từ chối (<code>Migration checksum mismatch</code>). Muốn thay đổi? Viết migration <strong>mới</strong> (V4…) sửa tiếp.'),
        ul([
          '<strong>Chỉ tiến, không lùi (forward-only):</strong> không "undo". Để hoàn tác một thay đổi đã chạy, viết migration mới đảo ngược nó. Nên có kế hoạch sao lưu trước các thay đổi nguy hiểm.',
          '<strong>Mỗi migration một mục đích</strong>, nhỏ và dễ review; DDL (đổi cấu trúc) và dữ liệu lớn nên tách riêng.',
          '<strong>PostgreSQL chạy mỗi migration trong một transaction</strong>: lỗi giữa chừng thì cả file được hoàn tác. Một số lệnh (ví dụ <code>CREATE INDEX CONCURRENTLY</code>) không chạy được trong transaction: cần cấu hình riêng cho script đó (xem tài liệu Flyway về <code>executeInTransaction</code>).',
          '<strong>Hai nhánh cùng thêm migration</strong> với số phiên bản trùng/chen nhau gây xung đột khi gộp. Thống nhất quy tắc đánh số (ví dụ dùng thời gian <code>V20261204_1530__…</code>) hoặc chạy migration kiểm tra trong CI.',
          '<strong>Môi trường đã có sẵn dữ liệu</strong> (database cũ chưa dùng Flyway)? Dùng <code>spring.flyway.baseline-on-migrate=true</code> với <code>baseline-version</code> để đánh dấu "đã ở phiên bản X".',
        ]),

        h('5. Migration an toàn khi triển khai không gián đoạn'),
        p('Khi triển khai, <strong>code cũ và code mới chạy song song một lúc</strong> (rolling update, bài 67), và cả hai dùng chung một database. Migration phải <em>tương thích ngược</em> với code cũ. Mẫu <strong>expand → migrate → contract</strong> chia một thay đổi phá vỡ thành các bước an toàn:'),
        table(['Bước', 'Migration', 'Code'], [
          ['1. <strong>Expand</strong>', 'Thêm cột mới <code>full_name</code> (cho phép NULL)', 'Code cũ vẫn chạy bình thường (không biết cột mới)'],
          ['2. <strong>Dual write</strong>', 'Backfill dữ liệu cũ sang cột mới theo lô', 'Triển khai code mới ghi cả hai cột, đọc cột mới'],
          ['3. <strong>Contract</strong>', 'Sau khi mọi instance là code mới và đã kiểm chứng: đặt <code>NOT NULL</code>, xoá cột cũ <code>name</code>', 'Code chỉ dùng cột mới'],
        ]),
        ul([
          '<strong>Đổi tên cột/bảng</strong> trực tiếp sẽ làm code cũ hỏng ngay: thay bằng thêm mới → sao chép → xoá cũ qua nhiều lần phát hành.',
          '<strong>Thêm cột <code>NOT NULL</code> không có giá trị mặc định</strong> trên bảng đang có dữ liệu thất bại; thêm cột nullable, backfill, rồi mới đặt <code>NOT NULL</code>.',
          '<strong>Bảng lớn:</strong> <code>ALTER TABLE</code> và tạo index có thể khoá bảng lâu. Tạo index bằng <code>CONCURRENTLY</code>, backfill theo lô nhỏ, thử trên bản sao dữ liệu thật trước.',
        ]),

        h('6. Liquibase và so sánh'),
        code(J`
# db/changelog/db.changelog-master.yaml
databaseChangeLog:
  - changeSet:
      id: 1-create-members
      author: an
      changes:
        - createTable:
            tableName: members
            columns:
              - column: { name: id,    type: BIGINT, autoIncrement: true, constraints: { primaryKey: true } }
              - column: { name: email, type: VARCHAR(255), constraints: { nullable: false, unique: true } }
      rollback:
        - dropTable: { tableName: members }
`, { lang: 'yaml', title: 'Liquibase: changelog dạng YAML' }),
        table(['', 'Flyway', 'Liquibase'], [
          ['Cách viết', 'File SQL thuần (hoặc Java)', 'Changelog YAML/XML/JSON/SQL, mô tả thay đổi trừu tượng'],
          ['Độ dốc học', 'Thấp: ai biết SQL là dùng được', 'Cao hơn'],
          ['Hoàn tác (rollback)', 'Bản miễn phí không có undo tự động', 'Có thể khai báo <code>rollback</code> cho từng changeset'],
          ['Độc lập loại DB', 'Viết SQL theo từng DB', 'Trừu tượng hoá, một changelog cho nhiều DB'],
          ['Boot 4', '<code>spring-boot-starter-flyway</code>', '<code>spring-boot-starter-liquibase</code>'],
        ]),
        tip('Với đa số dự án chỉ dùng một loại database, <strong>Flyway + SQL thuần</strong> là lựa chọn đơn giản và dễ đọc nhất. Chọn Liquibase khi cần hỗ trợ nhiều DB từ một nguồn hoặc cần rollback khai báo sẵn.'),
        note('Migration cũng phải được <strong>kiểm thử</strong>: chạy toàn bộ migration trên một PostgreSQL thật rồi để Hibernate <code>validate</code> (bài 46 làm điều này bằng Testcontainers). Bước này bắt các lỗi "entity không khớp schema" ngay trong CI thay vì lúc triển khai.'),
      ],
      summary: [
        'Schema phải có phiên bản như code: migration chạy theo thứ tự, đúng một lần, có lịch sử.',
        'Boot 4: dùng <code>spring-boot-starter-flyway</code> (không chỉ <code>flyway-core</code>); <code>ddl-auto: validate</code>.',
        'Tên file <code>V&lt;số&gt;__mô_tả.sql</code>; không bao giờ sửa migration đã áp dụng; chỉ tiến (forward-only).',
        'Expand → migrate → contract để thay đổi phá vỡ mà không gián đoạn; cẩn thận bảng lớn.',
        'Flyway (SQL thuần) cho đơn giản; Liquibase khi cần trừu tượng/rollback khai báo.',
      ],
      exercises: [
        { title: 'Migration đầu tiên', desc: 'Thêm <code>spring-boot-starter-flyway</code>, tạo <code>V1__init_schema.sql</code> như trên cho database trống, bật <code>ddl-auto: validate</code>. Khởi động và xem bảng <code>flyway_schema_history</code>.', hint: 'Nếu bạn đã tạo bảng thủ công trước đó, xoá database hoặc dùng baseline.' },
        { title: 'Sửa migration đã chạy', desc: 'Sửa một chữ trong <code>V1__init_schema.sql</code> sau khi đã áp dụng, khởi động lại và đọc lỗi checksum. Hoàn tác file và thêm <code>V2</code> để đạt cùng mục đích đúng cách.', hint: 'Đây là lỗi mà mọi đội đều gặp ít nhất một lần.' },
        { title: 'Đổi tên cột an toàn', desc: 'Với bảng <code>members</code>, đổi cột <code>name</code> thành <code>full_name</code> theo mẫu expand → migrate → contract qua 3 migration, mô tả code Java cần đổi ở mỗi bước.', hint: 'Giữa bước 1 và 3, cả code cũ lẫn mới phải chạy được với cùng database.' },
        { title: 'Dữ liệu lớn', desc: 'Sinh 1 triệu dòng vào <code>loans</code>. Thêm cột <code>fine_cents INT NOT NULL DEFAULT 0</code> và index bằng cách an toàn; đo thời gian và so sánh việc tạo index thường với <code>CONCURRENTLY</code> (script chạy ngoài transaction).', hint: '<code>generate_series(1, 1000000)</code> để sinh dữ liệu (bài 26).' },
      ],
      quiz: [
        { q: 'Bạn sửa nội dung file <code>V1__init.sql</code> đã chạy ở môi trường test. Điều gì xảy ra ở lần khởi động tiếp theo?', options: ['Flyway tự chạy lại file', 'Flyway báo lỗi checksum không khớp và từ chối khởi động', 'Không có gì', 'Flyway xoá database'], answer: 1, explain: 'Checksum của migration đã áp dụng được lưu lại. Muốn đổi, thêm migration mới.' },
        { q: 'Ở Spring Boot 4, vì sao thêm mỗi <code>flyway-core</code> có thể khiến migration không chạy?', options: ['Flyway bị gỡ', 'Auto-configuration được module hoá: cần <code>spring-boot-starter-flyway</code>', 'Cần Gradle', 'Cần Java 25'], answer: 1, explain: 'Cấu hình tự động của Flyway nằm trong module riêng, được kéo vào qua starter.' },
        { q: 'Mẫu "expand → migrate → contract" dùng để làm gì?', options: ['Tăng tốc truy vấn', 'Thay đổi schema phá vỡ mà code cũ và mới vẫn chạy song song khi triển khai', 'Sao lưu database', 'Tạo index'], answer: 1, explain: 'Chia thay đổi thành các bước tương thích ngược nên triển khai không gián đoạn.' },
        { q: 'Giá trị nào của <code>spring.jpa.hibernate.ddl-auto</code> phù hợp khi Flyway quản lý schema?', options: ['<code>create-drop</code>', '<code>update</code>', '<code>validate</code> (hoặc <code>none</code>)', '<code>create</code>'], answer: 2, explain: 'Hibernate chỉ kiểm tra schema khớp entity, không tự thay đổi database.' },
      ],
    },

  });
})();
