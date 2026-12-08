(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 57 ───────────────────────── */
    57: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Chạy tác vụ định kỳ bằng @Scheduled (fixedRate, fixedDelay, cron, múi giờ) và hiểu các hạn chế',
        'Chạy tác vụ bất đồng bộ bằng @Async với executor đúng; xử lý lỗi và ngữ cảnh',
        'Giải quyết bài toán "nhiều instance cùng chạy một job" bằng khoá phân tán',
        'Biết khi nào cần Spring Batch và các khái niệm cốt lõi; tự viết xử lý theo lô an toàn khi chưa cần Batch',
      ],
      blocks: [
        h('1. @Scheduled — tác vụ định kỳ'),
        code(J`
@Configuration
@EnableScheduling
@EnableAsync
class SchedulingConfig { }

@Component
class OverdueReminderJob {

    private static final Logger log = LoggerFactory.getLogger(OverdueReminderJob.class);

    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")        // 08:00 mỗi ngày theo giờ Việt Nam
    void sendDailyReminders() {
        log.info("Bắt đầu nhắc hạn trả sách");
        …
    }

    @Scheduled(fixedDelay = 30, timeUnit = TimeUnit.SECONDS)           // 30s SAU KHI lần chạy trước KẾT THÚC
    void cleanExpiredTokens() { … }

    @Scheduled(fixedRate = 5, timeUnit = TimeUnit.MINUTES, initialDelay = 1)   // cứ 5 phút (tính từ lúc BẮT ĐẦU lần trước)
    void refreshCache() { … }
}
`),
        table(['Thuộc tính', 'Ý nghĩa', 'Lưu ý'], [
          ['<code>fixedDelay</code>', 'Chờ N sau khi lần trước <strong>kết thúc</strong>', 'Không bao giờ chồng chéo; chọn mặc định'],
          ['<code>fixedRate</code>', 'Bắt đầu mỗi N, tính từ lúc <strong>bắt đầu</strong> lần trước', 'Nếu một lần chạy lâu hơn N, các lần sau bị dồn/trễ (hoặc chồng lên trên scheduler nhiều luồng)'],
          ['<code>cron</code>', 'Biểu thức 6 trường: giây phút giờ ngày tháng thứ', 'Luôn đặt <code>zone</code> tường minh; mặc định là múi giờ của JVM'],
          ['<code>initialDelay</code>', 'Chờ trước lần chạy đầu', 'Tránh chạy ngay lúc ứng dụng còn đang khởi động'],
        ]),
        ul([
          '<strong>Scheduler mặc định chỉ có 1 luồng</strong> (<code>ThreadPoolTaskScheduler</code>): một job chạy lâu làm các job khác chờ. Tăng bằng <code>spring.task.scheduling.pool.size=…</code>, hoặc dùng virtual thread (bài 58). Khi bật virtual threads, Boot cấu hình scheduler dùng virtual thread cho mỗi lần chạy.',
          '<strong>Method <code>@Scheduled</code> không nhận tham số và không trả về giá trị</strong> có ý nghĩa; lỗi ném ra được ghi log và lần chạy sau vẫn diễn ra (nhưng hãy bắt lỗi để xử lý có chủ ý).',
          '<strong>Virtual thread là luồng daemon</strong>: nếu ứng dụng chỉ có job định kỳ chạy trên virtual thread, JVM có thể thoát. Đặt <code>spring.main.keep-alive=true</code> nếu ứng dụng không có web server.',
          '<code>@Scheduled</code> hoạt động qua <code>@EnableScheduling</code> và bean post-processor, <em>không</em> qua proxy: nó không bị bẫy self-invocation, nhưng cũng không "kế thừa" <code>@Transactional</code> trừ khi method được gọi qua proxy: tách logic vào service có <code>@Transactional</code> và gọi từ job.',
        ]),
        warn('<strong>Đánh thức theo thời gian không có nghĩa là chạy đúng một lần.</strong> Nếu bạn chạy 3 instance của ứng dụng, mỗi instance tự có scheduler và job chạy <strong>3 lần</strong> (3 email nhắc hạn cho mỗi hội viên!). Xem mục 3.'),

        h('2. @Async — chạy nền'),
        code(J`
@Service
class WelcomeService {

    @Async                                                       // chạy trên executor, người gọi không phải chờ
    public void sendWelcomeMail(String to) { mailer.send(to, "Chào mừng đến thư viện"); }

    @Async
    public CompletableFuture<Report> buildReportAsync(YearMonth month) {
        return CompletableFuture.completedFuture(reports.build(month));       // có kết quả: trả CompletableFuture
    }
}
`),
        ul([
          'Boot tự cấu hình một <code>AsyncTaskExecutor</code> tên <code>applicationTaskExecutor</code> khi không có <code>Executor</code> nào khác. Với virtual threads bật, đó là <code>SimpleAsyncTaskExecutor</code> dùng virtual thread; ngược lại là <code>ThreadPoolTaskExecutor</code> (chỉnh bằng <code>spring.task.execution.pool.*</code>).',
          'Chỉ định executor riêng: <code>@Async("emailExecutor")</code>.',
          '<strong>Hoạt động qua proxy</strong> (bài 22): gọi <code>this.sendWelcomeMail()</code> trong cùng bean không chạy bất đồng bộ; method phải <code>public</code> và gọi từ bean khác.',
          '<strong>Lỗi trong <code>void @Async</code> bị nuốt</strong> (người gọi đã đi tiếp): cài <code>AsyncUncaughtExceptionHandler</code> hoặc bắt và ghi log bên trong; với <code>CompletableFuture</code> hãy xử lý lỗi ở chuỗi kết quả.',
          '<strong>Mất ngữ cảnh:</strong> <code>SecurityContext</code>, MDC (<code>requestId</code>), transaction <em>không</em> tự sang luồng mới: dùng <code>TaskDecorator</code> để sao chép MDC, và đừng mong <code>@Async</code> chạy trong cùng transaction với người gọi.',
          '<strong>Chạy sau commit:</strong> việc nền phụ thuộc dữ liệu vừa ghi nên gọi sau commit (<code>@TransactionalEventListener(AFTER_COMMIT)</code> + <code>@Async</code>, bài 41), nếu không luồng nền có thể đọc thấy dữ liệu chưa commit.',
          'Việc nền quan trọng phải <strong>bền vững</strong>: <code>@Async</code> mất khi ứng dụng sập. Với thao tác không được phép mất, dùng hàng đợi/outbox (bài 55, 74).',
        ]),

        h('3. Nhiều instance chạy cùng một job'),
        p('Nhân đôi ứng dụng để chịu tải nghĩa là nhân đôi mọi scheduler. Cần đảm bảo <strong>chỉ một instance</strong> thực hiện job tại một thời điểm:'),
        table(['Cách', 'Ý tưởng', 'Ghi chú'], [
          ['<strong>Khoá bằng database</strong>', '<code>pg_try_advisory_xact_lock</code>, hoặc bảng khoá', 'Không cần hạ tầng mới nếu đã có PostgreSQL'],
          ['<strong>ShedLock</strong> (thư viện)', 'Khoá phân tán qua JDBC/Redis, annotation <code>@SchedulerLock</code>', 'Phổ biến, chín muồi; đối chiếu hỗ trợ Boot 4'],
          ['<strong>Một instance chuyên chạy job</strong>', 'Tách ứng dụng "worker" riêng (profile)', 'Đơn giản; nhưng thêm một đơn vị triển khai'],
          ['<strong>Bộ lập lịch bên ngoài</strong>', 'Kubernetes CronJob chạy một container theo lịch', 'Tách hẳn khỏi API (bài 67)'],
        ]),
        code(J`
@Component
class OverdueReminderJob {

    private final JdbcClient jdbc;
    private final TransactionTemplate tx;
    private final ReminderService reminders;

    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")
    void sendDailyReminders() {
        tx.executeWithoutResult(status -> {
            // Khoá cố vấn của PostgreSQL gắn với transaction: tự nhả khi transaction kết thúc (kể cả khi lỗi/crash)
            Boolean acquired = jdbc.sql("SELECT pg_try_advisory_xact_lock(:key)")
                    .param("key", 20261204L)                                 // hằng số định danh job này
                    .query(Boolean.class).single();
            if (!Boolean.TRUE.equals(acquired)) {
                return;                                                      // instance khác đang chạy: bỏ qua
            }
            reminders.sendAllDue();
        });
    }
}
`, { title: 'Chỉ một instance chạy job nhờ advisory lock' }),
        ul([
          '<strong>Job phải idempotent</strong> kể cả khi có khoá: khoá giảm trùng lặp nhưng không phải bảo hiểm tuyệt đối (instance chết giữa chừng, đồng hồ lệch). Đánh dấu "đã nhắc ngày hôm nay" trong database (bài 55: bảng <code>processed_events</code> hoặc cột <code>last_reminded_on</code>).',
          '<strong>Đồng hồ:</strong> job theo cron phụ thuộc đồng hồ của máy; dùng <code>Clock</code> được tiêm (bài 23) cho phần logic để kiểm thử được.',
          '<strong>Quan sát:</strong> ghi log bắt đầu/kết thúc/thời lượng/số bản ghi xử lý, và cảnh báo khi job không chạy (heartbeat/metric, bài 61).',
        ]),
        h3('Kiểm thử job'),
        code(J`
@Test
void sendsReminderOnlyForLoansDueTomorrow() {
    var clock = Clock.fixed(Instant.parse("2026-12-04T01:00:00Z"), ZoneOffset.UTC);
    var job = new OverdueReminderService(loans, notifier, clock);

    job.sendAllDue();                                    // gọi THẲNG logic, không đợi cron

    verify(notifier).remind(loanDueOn("2026-12-05"));
    verifyNoMoreInteractions(notifier);
}
`),
        tip('Tách <strong>"khi nào chạy"</strong> (một <code>@Scheduled</code> mỏng) khỏi <strong>"chạy cái gì"</strong> (service có thể gọi trực tiếp, kiểm thử, hoặc kích hoạt thủ công qua endpoint quản trị). Đừng test cron bằng cách chờ thật.'),

        h('4. Spring Batch'),
        p('<strong>Spring Batch</strong> là khung cho xử lý <em>theo lô, khối lượng lớn, có thể chạy lâu, có thể khởi động lại</em>: nhập 5 triệu dòng CSV, kết toán cuối tháng, di chuyển dữ liệu. Nó cung cấp thứ bạn khó tự viết đúng: theo dõi tiến độ, <strong>khởi động lại từ chỗ hỏng</strong>, bỏ qua/thử lại bản ghi lỗi, chia lô giao dịch.'),
        code(J`
Job ──gồm──► Step 1 ──► Step 2 ──► Step 3
              │
              └─ Step "hướng khối" (chunk):  lặp { đọc N bản ghi → xử lý từng bản ghi → ghi cả khối trong MỘT transaction }
                     ItemReader<I>  →  ItemProcessor<I,O>  →  ItemWriter<O>

JobRepository: lưu siêu dữ liệu (job nào đã chạy, tham số, trạng thái, vị trí đã đọc) → cho phép restart
`, { lang: 'text' }),
        table(['Khái niệm', 'Ý nghĩa'], [
          ['<strong>Job</strong> / <strong>JobInstance</strong> / <strong>JobExecution</strong>', 'Một quy trình; một lần chạy với bộ tham số cụ thể; một lần thử thực thi (nhiều lần nếu restart)'],
          ['<strong>Step</strong>', 'Một bước. Hai kiểu: <em>tasklet</em> (một việc) và <em>chunk-oriented</em> (đọc/xử lý/ghi theo khối)'],
          ['<strong>Chunk</strong>', 'Số bản ghi xử lý trong một transaction (ví dụ 500); lỗi ở khối nào thì chỉ hoàn tác khối đó'],
          ['<strong>JobParameters</strong>', 'Tham số định danh một lần chạy (ví dụ <code>month=2026-11</code>); cùng tham số = cùng JobInstance'],
          ['<strong>Skip / Retry</strong>', 'Bỏ qua tối đa N bản ghi lỗi; thử lại lỗi tạm thời'],
        ]),
        code(J`
// Hợp đồng ba thành phần của xử lý hướng khối
public interface ItemReader<T>      { T read() throws Exception; }                    // trả null khi hết dữ liệu
public interface ItemProcessor<I,O> { O process(I item) throws Exception; }           // trả null = bỏ bản ghi này
public interface ItemWriter<T>      { void write(Chunk<? extends T> chunk) throws Exception; }   // ghi CẢ KHỐI (nhận Chunk)
`),
        ul([
          'Boot khởi chạy job ngay khi ứng dụng khởi động nếu chỉ có một bean <code>Job</code> (<code>JobLauncherApplicationRunner</code>). Tắt bằng <code>spring.batch.job.enabled=false</code> khi bạn muốn tự kích hoạt (qua <code>@Scheduled</code>, endpoint, Kubernetes CronJob); chọn job bằng <code>spring.batch.job.name</code> nếu có nhiều job.',
          'Tham số job truyền ở dòng lệnh <strong>không có <code>--</code></strong>: <code>java -jar app.jar month=2026-11</code>; khởi động lại job hỏng phải truyền lại <em>đầy đủ</em> tham số.',
          '<strong>Nơi lưu siêu dữ liệu:</strong> Boot hỗ trợ lưu trong bộ nhớ, JDBC hoặc MongoDB. Production <strong>phải dùng kho bền vững</strong> (starter <code>spring-boot-starter-batch-jdbc</code>), nếu không mất khả năng restart; thuộc tính như <code>spring.batch.jdbc.table-prefix</code> chỉnh bảng của Batch (quản lý schema bằng Flyway, bài 42).',
          'Thêm <code>@EnableBatchProcessing</code> hoặc kế thừa <code>DefaultBatchConfiguration</code> khiến cấu hình tự động của Boot <strong>lùi lại</strong> (kể cả khởi tạo schema): chỉ làm khi bạn cần tự kiểm soát hoàn toàn.',
          '<code>@BatchDataSource</code>, <code>@BatchTransactionManager</code>, <code>@BatchTaskExecutor</code> chọn hạ tầng riêng cho Batch khi ứng dụng có nhiều bean cùng loại.',
        ]),
        note('Spring Batch 6 thay đổi đáng kể engine xử lý theo khối (bước hướng khối mới <code>ChunkOrientedStep</code>; <code>SimpleChunkProcessor</code> bị deprecated từ 6.0), và 6.1 thêm <code>@JobParameter</code> (tiêm tham số job vào bean <code>@StepScope</code> thay cho <code>@Value("#{jobParameters[…]}")</code>) cùng <code>PageableItemReader</code>. Vì cú pháp builder (<code>JobBuilder</code>/<code>StepBuilder</code>…) khác nhau giữa Batch 5 và 6, bài này không trình bày code dựng job: hãy làm theo phần "Configuring a Step" trong tài liệu Spring Batch 6.x đúng phiên bản Boot của bạn.'),
        table(['', 'Chỉ cần @Scheduled + service tự viết', 'Dùng Spring Batch'], [
          ['Khối lượng', 'Vài nghìn bản ghi, chạy vài giây–phút', 'Hàng triệu bản ghi, chạy hàng giờ'],
          ['Khởi động lại từ chỗ hỏng', 'Tự viết', 'Có sẵn'],
          ['Bỏ qua/thử lại bản ghi lỗi', 'Tự viết', 'Cấu hình'],
          ['Theo dõi lịch sử chạy', 'Tự viết bảng nhật ký', 'Có sẵn (JobRepository)'],
          ['Độ phức tạp thêm vào', 'Thấp', 'Cao hơn (khái niệm, bảng metadata, cấu hình)'],
        ]),
        h3('Khi chưa cần Batch: xử lý theo lô tự viết cho an toàn'),
        code(J`
@Service
class DueReminderService {

    private static final int BATCH = 500;

    void sendAllDue() {
        UUID lastId = new UUID(0, 0);
        while (true) {
            // Keyset pagination: ổn định và nhanh với dữ liệu lớn (bài 39), không dùng OFFSET
            List<DueLoan> batch = jdbc.sql("""
                    SELECT l.id, m.email, i.title FROM loans l
                      JOIN members m ON m.id = l.member_id
                      JOIN items i   ON i.id = l.item_id
                     WHERE l.returned_on IS NULL AND l.due_on = :due AND l.reminded_on IS NULL AND l.id > :last
                     ORDER BY l.id LIMIT :limit
                    """)
                    .param("due", tomorrow()).param("last", lastId).param("limit", BATCH)
                    .query(DueLoan.class).list();
            if (batch.isEmpty()) return;

            batch.forEach(this::remindAndMark);                              // mỗi bản ghi: gửi + đánh dấu (idempotent)
            lastId = batch.getLast().id();                                   // SequencedCollection.getLast() (bài 13)
        }
    }

    @Transactional
    void remindAndMark(DueLoan loan) {
        notifier.remind(loan);
        jdbc.sql("UPDATE loans SET reminded_on = :d WHERE id = :id").param("d", today()).param("id", loan.id()).update();
    }
}
`),
        ul([
          '<strong>Transaction ngắn</strong>: mỗi bản ghi hoặc mỗi lô nhỏ, không phải cả một giờ (bài 41).',
          '<strong>Có thể chạy lại an toàn</strong>: cột <code>reminded_on</code> khiến chạy lại không gửi trùng; job hỏng giữa chừng thì lần sau tiếp tục phần chưa làm.',
          '<strong>Không tải hết vào bộ nhớ</strong>: xử lý theo trang bằng keyset; đặt kích thước lô cố định.',
        ]),
      ],
      summary: [
        '<code>@Scheduled</code>: <code>fixedDelay</code> là mặc định an toàn; luôn đặt <code>zone</code> cho cron; scheduler mặc định 1 luồng.',
        '<code>@Async</code>: qua proxy, lỗi <code>void</code> bị nuốt, mất ngữ cảnh (MDC, security, transaction); việc quan trọng cần hàng đợi bền vững.',
        'Nhiều instance → job chạy nhiều lần: dùng khoá (advisory lock, ShedLock), tách worker hoặc CronJob, và luôn làm job idempotent.',
        'Spring Batch cho khối lượng lớn cần restart/skip/retry (kho metadata bền vững); chưa cần thì viết theo lô keyset có đánh dấu tiến độ.',
      ],
      exercises: [
        { title: 'Job nhắc hạn', desc: 'Cài <code>OverdueReminderService</code> với <code>Clock</code> tiêm vào và <code>@Scheduled(cron…, zone…)</code> mỏng gọi nó. Viết test với <code>Clock.fixed</code> gọi thẳng service mà không chờ cron.', hint: 'Thêm cột <code>reminded_on</code> bằng migration Flyway để tránh gửi trùng.' },
        { title: 'Hai instance, một job', desc: 'Chạy hai instance và thấy job chạy hai lần. Thêm <code>pg_try_advisory_xact_lock</code> và chứng minh chỉ một instance thực hiện. Giải thích điều gì xảy ra nếu instance giữ khoá chết giữa chừng.', hint: 'Khoá gắn với transaction nên tự nhả khi kết nối đóng.' },
        { title: '@Async và ngữ cảnh', desc: 'Gọi một method <code>@Async</code> và log <code>requestId</code> (MDC) ở trong đó: quan sát nó mất. Thêm <code>TaskDecorator</code> sao chép MDC và xác nhận. Thử gọi <code>this.method()</code> để thấy <code>@Async</code> không có tác dụng.', hint: 'Bean <code>TaskDecorator</code> được Boot gắn vào executor tự cấu hình.' },
        { title: 'Xử lý theo lô tự viết', desc: 'Sinh 200.000 khoản mượn hạn trả ngày mai. Xử lý bằng <code>sendAllDue</code> theo keyset (lô 500), ngắt ứng dụng giữa chừng bằng cách ném lỗi giả, rồi chạy lại và chứng minh không có bản ghi nào bị nhắc hai lần.', hint: 'Đo thời gian và bộ nhớ; so sánh với tải toàn bộ vào <code>List</code>.' },
      ],
      quiz: [
        { q: 'Khác biệt giữa <code>fixedRate</code> và <code>fixedDelay</code>?', options: ['Không khác', '<code>fixedRate</code> tính từ lúc bắt đầu lần trước; <code>fixedDelay</code> tính từ lúc kết thúc lần trước', 'fixedDelay chỉ dùng cho cron', 'fixedRate chặn luồng'], answer: 1, explain: '<code>fixedDelay</code> không bao giờ chồng chéo các lần chạy.' },
        { q: 'Chạy 3 instance, job <code>@Scheduled</code> chạy mấy lần mỗi chu kỳ (nếu không có khoá)?', options: ['1', '3', '0', 'Tuỳ cron'], answer: 1, explain: 'Mỗi instance có scheduler riêng. Cần khoá phân tán hoặc tách worker.' },
        { q: 'Vì sao lỗi trong method <code>void @Async</code> dễ bị bỏ sót?', options: ['Vì Java cấm', 'Người gọi đã đi tiếp nên exception không có nơi nào nhận; cần handler hoặc bắt và log bên trong', 'Vì @Async tự retry', 'Vì lỗi bị mã hoá'], answer: 1, explain: 'Cài <code>AsyncUncaughtExceptionHandler</code> hoặc xử lý lỗi trong method.' },
        { q: 'Khi nào Spring Batch là lựa chọn hợp lý hơn tự viết?', options: ['Job chạy 2 giây trên 100 bản ghi', 'Xử lý hàng triệu bản ghi lâu, cần restart từ chỗ hỏng, skip/retry và lịch sử chạy', 'Chỉ khi dùng Kafka', 'Không bao giờ'], answer: 1, explain: 'Batch cung cấp restart, skip/retry và theo dõi sẵn; với khối lượng nhỏ nó là thừa.' },
      ],
    },

    /* ───────────────────────── BÀI 58 ───────────────────────── */
    58: {
      time: '110 phút', level: 'Nâng cao',
      goals: [
        'Bật virtual threads trong Spring Boot và biết chính xác thành phần nào được chuyển sang virtual thread',
        'Xác định nút thắt mới xuất hiện sau khi bỏ giới hạn luồng: connection pool, dịch vụ phía sau, bộ nhớ',
        'Đo hiệu năng trước/sau bằng thí nghiệm tải có kiểm soát và đọc kết quả đúng cách',
        'Nhận biết và xử lý pinning, ThreadLocal/MDC, các lưu ý về cấu hình pool luồng',
        'Quyết định có nên bật virtual threads cho từng ứng dụng',
      ],
      blocks: [
        h('1. Nhắc lại: bài toán virtual threads giải quyết'),
        p('Ở bài 19 bạn đã thấy: mô hình "một luồng cho một request" đơn giản và dễ debug, nhưng khi phần lớn thời gian chỉ <em>chờ</em> (DB, HTTP), luồng nền tảng (platform thread) trở thành nút thắt. <strong>Virtual thread</strong> cho phép giữ code đồng bộ mà vẫn phục vụ hàng chục nghìn tác vụ đang chờ. Bài này đưa nó vào <strong>một ứng dụng Spring Boot thật</strong>, và quan trọng hơn: <em>đo xem nó có giúp ích không</em>.'),

        h('2. Bật trong Spring Boot'),
        code(J`
spring:
  threads:
    virtual:
      enabled: true
`, { lang: 'yaml', title: 'application.yml' }),
        ul([
          '<strong>Yêu cầu:</strong> Java 21 trở lên; tài liệu Spring Boot khuyến nghị <strong>Java 24 trở lên</strong> để tránh hầu hết các vấn đề pinning (bài 19). Khoá học dùng Java 25.',
          '<strong>Web server nhúng</strong> (Tomcat, Jetty): mỗi request được xử lý bằng một virtual thread.',
          '<strong><code>applicationTaskExecutor</code></strong> trở thành <code>SimpleAsyncTaskExecutor</code> dùng virtual thread: ảnh hưởng tới <code>@Async</code>, xử lý async của Spring MVC, executor của GraphQL (Callable), kênh tin nhắn WebSocket, khởi tạo bean nền, JPA bootstrap.',
          '<strong>Scheduler</strong> (<code>@Scheduled</code>): Boot cấu hình <code>SimpleAsyncTaskScheduler</code> dùng virtual thread (bài 57).',
          '<strong>HTTP client dựa trên JDK</strong> (<code>java.net.http.HttpClient</code>) do Boot cấu hình cũng dùng virtual thread khi thuộc tính này bật.',
          'Các thuộc tính cấu hình pool luồng (<code>spring.task.execution.pool.*</code>, <code>server.tomcat.threads.*</code>) <strong>không còn tác dụng giới hạn</strong>: virtual thread chạy trên một pool carrier của toàn JVM. Việc giới hạn đồng thời giờ phải làm bằng <strong>Semaphore / <code>@ConcurrencyLimit</code></strong> (bài 19, 52).',
          'Listener của Kafka/RabbitMQ <strong>có thể không tự chuyển</strong> sang virtual thread: kiểm tra tài liệu của từng thư viện (Spring Kafka cho phép đặt <code>AsyncTaskExecutor</code> cho listener container).',
        ]),
        note('Chi tiết chính xác thành phần nào được chuyển có thể thay đổi giữa các phiên bản Boot; trang "Task Execution and Scheduling" và phần "Virtual threads" của <code>SpringApplication</code> trong tài liệu Boot 4.2 là nguồn đáng tin nhất. Mọi tuyên bố về hiệu năng phải được <strong>đo</strong>, không suy đoán.'),

        h('3. Nút thắt mới: những thứ vẫn có giới hạn'),
        p('Virtual thread xoá giới hạn <em>số luồng</em>, không xoá giới hạn của <em>thứ khác</em>. Khi bỏ đi nút thắt đầu tiên, nút thắt tiếp theo lộ ra, thường nặng nề hơn:'),
        table(['Tài nguyên', 'Vì sao thành nút thắt', 'Cách xử lý'], [
          ['<strong>Connection pool DB</strong> (HikariCP, mặc định 10)', '10.000 request cùng muốn kết nối: 9.990 cái chờ lấy connection (và hết hạn <code>connectionTimeout</code>)', 'Chỉnh kích thước pool theo năng lực DB (không phải theo số request); đặt timeout; xem DB có chịu nổi không'],
          ['<strong>Database / dịch vụ phía sau</strong>', 'Hàng chục nghìn lời gọi đồng thời có thể làm quá tải chúng', 'Bulkhead (<code>@ConcurrencyLimit</code>, <code>Semaphore</code>); rate limit; backpressure'],
          ['<strong>Bộ nhớ</strong>', 'Mỗi request đang chờ giữ stack, đối tượng, buffer', 'Đo heap; giới hạn kích thước request/response; GC (bài 21)'],
          ['<strong>CPU</strong>', 'Tác vụ nặng CPU không hưởng lợi', 'Giữ pool cỡ số nhân cho việc tính toán (bài 19)'],
          ['<strong>Hạn mức của API ngoài</strong>', 'Gọi nhiều hơn mức cho phép → 429', 'Giới hạn đồng thời theo đối tác (bài 52)'],
        ]),
        warn('Một lỗi hay gặp: bật virtual threads, <em>ném</em> 5.000 request đồng thời vào một ứng dụng có pool DB 10 kết nối và thấy <strong>thời gian phản hồi xấu hơn trước</strong> (vì giờ mọi thứ cùng tranh connection thay vì xếp hàng ở tầng web). Tăng số luồng không phải là mục tiêu: <strong>độ trễ và thông lượng tổng thể</strong> mới là mục tiêu.'),

        h('4. Đo trước khi tin: thí nghiệm tải'),
        code(J`
// Endpoint thử nghiệm: mô phỏng chờ I/O (DB/HTTP chậm 200 ms) rồi trả kết quả
@RestController
class LoadTestController {

    @GetMapping("/lab/slow")
    Map<String, Object> slow() throws InterruptedException {
        Thread.sleep(Duration.ofMillis(200));                               // chặn: với platform thread giữ luồng, virtual thread nhả carrier
        return Map.of("thread", Thread.currentThread().toString(), "virtual", Thread.currentThread().isVirtual());
    }
}
`, { title: 'Endpoint thí nghiệm (chỉ để học, xoá trước khi triển khai)' }),
        code(J`
# Cấu hình A: virtual threads TẮT, Tomcat tối đa 200 luồng
java -jar app.jar --spring.threads.virtual.enabled=false --server.tomcat.threads.max=200

# Cấu hình B: virtual threads BẬT
java -jar app.jar --spring.threads.virtual.enabled=true

# Công cụ tải: hey (hoặc wrk, k6, JMeter): 2000 request, 1000 đồng thời
hey -n 2000 -c 1000 http://localhost:8080/lab/slow
`, { lang: 'bash' }),
        table(['Số liệu cần ghi', 'Ý nghĩa'], [
          ['Thông lượng (req/giây)', 'Cao hơn là tốt (với cùng tải)'],
          ['Độ trễ p50 / p95 / p99', 'Quan trọng hơn trung bình; đuôi (p99) lộ vấn đề xếp hàng'],
          ['Số luồng hệ điều hành (<code>jcmd Thread.print</code>, <code>jstat</code>)', 'Virtual thread không làm tăng số luồng OS'],
          ['Heap/GC (<code>-Xlog:gc</code>)', 'Chi phí bộ nhớ thay đổi'],
          ['Tỷ lệ lỗi / timeout', 'Hệ thống quá tải xử lý thế nào'],
        ]),
        p('Kết quả lý thuyết cho endpoint trên: với 1000 đồng thời và 200 luồng, mỗi "đợt" xử lý 200 request × 200 ms nên 2000 request mất khoảng <strong>2 giây</strong> và độ trễ p99 cao do xếp hàng; với virtual thread cả 1000 cùng chờ song song nên mất khoảng <strong>0,4 giây</strong>. Hãy tự đo để có số của <em>máy bạn</em>. Sau đó thay <code>Thread.sleep</code> bằng truy vấn database thật để thấy hiệu ứng nút thắt connection pool ở mục 3.'),
        tip('Thí nghiệm phải <strong>công bằng</strong>: cùng máy, cùng JVM, làm nóng (warm-up) trước, chạy nhiều lần, ghi lại cấu hình. Một con số đo một lần trên máy đang chạy việc khác chẳng nói lên điều gì.'),

        h('5. Cạm bẫy và cách phòng'),
        table(['Vấn đề', 'Mô tả', 'Xử lý'], [
          ['<strong>Pinning</strong>', 'Virtual thread bị ghim vào carrier khi chạy native/foreign function (với Java 24+, <code>synchronized</code> hầu như không còn gây pinning)', 'Dùng JFR, sự kiện <code>jdk.VirtualThreadPinned</code> (bài 63); giữ vùng ghim ngắn; cập nhật thư viện/JDBC driver'],
          ['<strong>ThreadLocal / MDC nặng</strong>', 'Mỗi virtual thread có bản sao riêng; hàng nghìn bản sao tốn bộ nhớ; không tự lan sang luồng khác', 'Giữ ThreadLocal nhỏ; cân nhắc <code>ScopedValue</code> (bài 20); sao chép MDC khi chuyển luồng'],
          ['<strong>Pool luồng tự tạo</strong>', 'Code cũ tạo <code>Executors.newFixedThreadPool</code> để "giới hạn" luồng', 'Thay bằng virtual-thread-per-task + Semaphore khi mục tiêu là giới hạn tài nguyên'],
          ['<strong>Ứng dụng không có web server</strong>', 'Virtual thread là luồng daemon: JVM có thể thoát sớm', '<code>spring.main.keep-alive=true</code>'],
          ['<strong>Công cụ giám sát cũ</strong>', 'Thread dump/profiler giả định ít luồng', 'Dùng JFR, <code>jcmd Thread.dump_to_file -format=json</code> (bài 63); cập nhật công cụ APM'],
          ['<strong>Code CPU-bound</strong>', 'Không nhanh hơn', 'Tách ra pool riêng có kích thước theo số nhân'],
        ]),
        code(J`
// Giới hạn tài nguyên tường minh thay cho "giới hạn nhờ ít luồng"
@Service
class ExternalReportClient {

    @ConcurrencyLimit(20)                                // tối đa 20 lời gọi đồng thời tới dịch vụ báo cáo (bài 52)
    public Report fetch(String id) { return restClient.get().uri("/reports/{id}", id).retrieve().body(Report.class); }
}
`),
        warn('<strong>Đừng pool virtual thread</strong> và đừng dùng kích thước pool luồng để "bảo vệ" một tài nguyên: nó mất tác dụng khi chuyển sang virtual thread. Hãy bảo vệ tài nguyên trực tiếp (connection pool có kích thước hợp lý, <code>Semaphore</code>, rate limit).'),

        h('6. Có nên bật không? Danh sách quyết định'),
        table(['Tình huống', 'Khuyến nghị'], [
          ['API Spring MVC gọi DB/HTTP, nhiều request đồng thời, Java 21+', '<strong>Thử bật</strong>: thường có lợi, ít rủi ro; <em>đo</em> trước/sau và chỉnh connection pool'],
          ['Ứng dụng CPU-bound (xử lý ảnh, mã hoá)', 'Không có lợi; giữ pool theo số nhân'],
          ['Đã dùng WebFlux ổn định', 'Chưa cần đổi (bài 53)'],
          ['Còn Java 17/21 với nhiều thư viện dùng <code>synchronized</code> + I/O', 'Cẩn trọng pinning; ưu tiên nâng lên Java 24+/25'],
          ['Ứng dụng nhỏ, tải thấp', 'Không cần; bật cũng không hại, nhưng đừng kỳ vọng thay đổi'],
        ]),
        note('Bật virtual threads là <strong>một dòng cấu hình</strong>, nên rất rẻ để thử nhưng cũng dễ bị thổi phồng. Quy trình tốt: đặt mục tiêu đo được (ví dụ p95 &lt; 300 ms ở 500 yêu cầu/giây), đo cấu hình hiện tại, bật, đo lại, chỉnh các nút thắt mới, rồi mới quyết định. Bài 61–63 cung cấp công cụ quan sát và chẩn đoán cho việc này.'),
      ],
      summary: [
        '<code>spring.threads.virtual.enabled=true</code> (Java 21+, khuyến nghị 24+): web server, <code>applicationTaskExecutor</code>, scheduler, HTTP client JDK dùng virtual thread.',
        'Cấu hình kích thước pool luồng mất tác dụng; giới hạn đồng thời phải làm bằng Semaphore/<code>@ConcurrencyLimit</code>.',
        'Nút thắt mới: connection pool DB, dịch vụ phía sau, bộ nhớ, CPU: virtual thread không xoá chúng.',
        'Luôn đo trước/sau với thí nghiệm tải công bằng (p50/p95/p99, số luồng OS, GC, lỗi).',
        'Cạm bẫy: pinning (native), ThreadLocal/MDC, pool tự tạo, ứng dụng không có web server (keep-alive), công cụ giám sát cũ.',
      ],
      exercises: [
        { title: 'Thí nghiệm A/B', desc: 'Thêm endpoint <code>/lab/slow</code> (200 ms). Chạy với virtual threads tắt (Tomcat 200 luồng) và bật; dùng <code>hey -n 2000 -c 1000</code>. Lập bảng thông lượng, p50/p95/p99, số luồng OS (<code>jcmd</code>) và kết luận.', hint: 'Làm nóng trước bằng một lượt tải nhỏ; chạy mỗi cấu hình ít nhất 3 lần.' },
        { title: 'Nút thắt connection pool', desc: 'Thay <code>sleep</code> bằng một truy vấn <code>SELECT pg_sleep(0.2)</code> qua <code>JdbcClient</code> với Hikari pool 10. Bật virtual threads và quan sát lỗi/timeout lấy connection khi tải lớn. Chỉnh <code>maximum-pool-size</code> và <code>connection-timeout</code> rồi đo lại.', hint: 'Metric <code>hikaricp.connections.pending</code> (bài 61) cho thấy hàng đợi lấy connection.' },
        { title: 'Bulkhead thay cho kích thước pool', desc: 'Thêm <code>@ConcurrencyLimit(20)</code> cho một method gọi dịch vụ ngoài chậm. Chạy 500 request đồng thời và chứng minh dịch vụ ngoài không bao giờ nhận quá 20 lời gọi cùng lúc (đếm bằng <code>AtomicInteger</code> phía dịch vụ giả).', hint: 'Đây là cách giữ giới hạn sau khi pool luồng không còn làm việc đó.' },
        { title: 'Săn pinning', desc: 'Ghi JFR (<code>-XX:StartFlightRecording</code>) khi chạy tải với virtual threads và tìm sự kiện <code>jdk.VirtualThreadPinned</code>. Giải thích kết quả (hoặc việc không có sự kiện nào) với Java 25.', hint: 'Mở file <code>.jfr</code> bằng <code>jfr print --events jdk.VirtualThreadPinned</code> hoặc JDK Mission Control.' },
      ],
      quiz: [
        { q: 'Sau khi bật virtual threads, thuộc tính <code>server.tomcat.threads.max=200</code> còn tác dụng giới hạn đồng thời không?', options: ['Có, vẫn giới hạn 200', 'Không: virtual thread chạy trên pool carrier chung; phải giới hạn tài nguyên bằng cách khác (Semaphore, pool DB…)', 'Chỉ khi dùng Jetty', 'Chỉ khi có @Async'], answer: 1, explain: 'Cấu hình pool luồng không còn là cơ chế bảo vệ; giới hạn trực tiếp tài nguyên.' },
        { q: 'Một lý do khiến độ trễ có thể xấu đi sau khi bật virtual threads?', options: ['Virtual thread luôn chậm hơn', 'Nhiều request cùng tranh một connection pool DB nhỏ, tạo nút thắt mới', 'Vì Java 25 không hỗ trợ', 'Vì mất cấu hình JSON'], answer: 1, explain: 'Xoá nút thắt luồng làm lộ nút thắt connection pool/dịch vụ phía sau.' },
        { q: 'Virtual threads KHÔNG giúp ích với loại tác vụ nào?', options: ['Chờ I/O (DB, HTTP)', 'Tính toán nặng CPU', 'Gọi nhiều dịch vụ song song', 'Server thread-per-request'], answer: 1, explain: 'Giới hạn là số nhân CPU; giữ pool cỡ số nhân cho việc tính toán.' },
        { q: 'Quy trình đúng để quyết định bật virtual threads?', options: ['Bật vì "hiện đại"', 'Đặt mục tiêu đo được, đo trước, bật, đo sau, chỉnh các nút thắt mới rồi quyết định', 'Không bao giờ bật', 'Chỉ đọc quảng cáo'], answer: 1, explain: 'Hiệu năng phải được chứng minh bằng số liệu của chính hệ thống bạn.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 7 ─────────────────────── */
    p7: {
      time: '18–24 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Mở rộng Library API thành một hệ thống nhiều thành phần giao tiếp qua HTTP, tin nhắn, sự kiện đẩy và tác vụ nền',
        'Áp dụng resilience (timeout, retry, bulkhead), messaging có idempotency, SSE, job định kỳ an toàn khi nhiều instance, virtual threads',
        'Chứng minh bằng test và thí nghiệm tải; chọn một giao diện nâng cao (GraphQL hoặc gRPC) có chủ đích',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Mở rộng <strong>Library API</strong> (Giai đoạn 6) theo các yêu cầu tích hợp dưới đây. Dự án này không thêm nhiều nghiệp vụ mới; nó kiểm chứng việc bạn <em>nối các hệ thống với nhau một cách chịu lỗi</em>.'),

        h('2. Yêu cầu'),
        h3('A. Gọi dịch vụ ngoài chịu lỗi (bài 51–52)'),
        ul([
          'Dịch vụ giả <strong>isbn-service</strong> (một ứng dụng Spring Boot nhỏ riêng, hoặc WireMock) cung cấp <code>GET /books/{isbn}</code>; có thể cấu hình chậm hoặc lỗi ngẫu nhiên.',
          '<code>IsbnLookup</code> bọc <strong>HTTP Service Client</strong> (hoặc <code>RestClient</code>) với connect/read timeout, ánh xạ DTO ngoài sang <code>BookMetadata</code> của bạn, chuyển tiếp <code>X-Request-Id</code>.',
          '<code>@EnableResilientMethods</code>: <code>@Retryable</code> chỉ với lỗi tạm thời (503/timeout), backoff luỹ thừa + jitter, <strong>không retry 4xx</strong>; <code>@ConcurrencyLimit</code> giới hạn đồng thời tới isbn-service.',
          'Khi tạo tài liệu, <strong>tra metadata ISBN</strong>; nếu dịch vụ hỏng thì <em>suy giảm có kiểm soát</em> (vẫn tạo tài liệu với dữ liệu rút gọn và đánh dấu <code>metadata_pending</code>), kèm job nền bổ sung sau.',
          'Test với WireMock: lỗi tạm thời rồi thành công (đúng 3 lần gọi), lỗi 400 (1 lần gọi), timeout, dịch vụ chết hẳn.',
        ]),
        h3('B. Sự kiện qua Kafka (bài 55)'),
        ul([
          'Khi tạo/trả khoản mượn, phát <code>LoanEvent</code> (có <code>eventId</code> UUID) lên topic <code>loan-events</code>, key = <code>memberId</code>, <strong>sau khi transaction commit</strong> (<code>@TransactionalEventListener(AFTER_COMMIT)</code>).',
          'Dịch vụ thứ hai <strong>notification-service</strong> (ứng dụng Spring Boot riêng, hoặc module) nhận sự kiện, ghi một "thông báo" vào bảng của nó; <strong>consumer idempotent</strong> bằng bảng <code>processed_events</code>.',
          'Lỗi xử lý: <code>DefaultErrorHandler</code> + <code>DeadLetterPublishingRecoverer</code> với backoff hữu hạn; tin hỏng vào <code>loan-events-dlt</code>; JSON bằng serializer Jackson 3, chỉ tin package của bạn.',
          '<strong>Ghi chú thiết kế (viết trong README):</strong> điều gì xảy ra nếu ứng dụng chết ngay sau khi commit nhưng trước khi gửi lên Kafka? Đề xuất cách khắc phục (gợi ý: outbox pattern, bài 74) và nêu rõ đây là điểm yếu còn lại của bản hiện tại.',
        ]),
        h3('C. Đẩy dữ liệu trực tiếp (bài 54)'),
        ul([
          '<code>GET /api/events</code> (SSE, chỉ <code>LIBRARIAN</code>) phát <code>loan-created</code>, <code>loan-returned</code>; có heartbeat, dọn emitter, <code>id</code> sự kiện.',
          'Một trang HTML tĩnh dùng <code>fetch</code> streaming (vì <code>EventSource</code> không gửi được header <code>Authorization</code>) hiển thị trực tiếp; CORS đúng (bài 49).',
          'Khi chạy 2 instance, thủ thư kết nối tới instance B vẫn thấy sự kiện xảy ra ở instance A (qua Kafka hoặc Redis Pub/Sub).',
        ]),
        h3('D. Tác vụ nền (bài 57)'),
        ul([
          '<code>@Scheduled</code> hằng ngày 08:00 giờ Việt Nam: nhắc hạn trả sách; <strong>chỉ một instance chạy</strong> (advisory lock) và <strong>idempotent</strong> (<code>reminded_on</code>); logic ở service có thể test với <code>Clock.fixed</code>.',
          'Job xử lý theo lô keyset (500/lô) để bổ sung metadata ISBN cho tài liệu <code>metadata_pending</code>; chạy lại an toàn.',
          'Tuỳ chọn mở rộng: Spring Batch nhập 100.000 tài liệu từ CSV (đối chiếu tài liệu Batch 6.x cho cú pháp job/step).',
        ]),
        h3('E. Một giao diện nâng cao: chọn một trong hai (bài 56)'),
        ul([
          '<strong>GraphQL:</strong> schema <code>Item</code>/<code>Author</code>/<code>Loan</code>, query <code>items</code> phân trang Connection, <code>@BatchMapping</code> cho tác giả, phân quyền <code>@PreAuthorize</code> ở service, test đếm truy vấn chứng minh không có N+1, GraphiQL chỉ ở profile dev.',
          '<strong>HOẶC gRPC:</strong> <code>library.proto</code> với <code>GetItem</code> và <code>StreamOverdue</code>, <code>@GrpcService</code>, mã trạng thái gRPC đúng, client với deadline, thử bằng <code>grpcurl</code>; bảo vệ bằng interceptor/JWT.',
          'Viết trong README 5–8 dòng giải thích <em>vì sao</em> bạn chọn cái này và khi nào REST vẫn đủ.',
        ]),
        h3('F. Virtual threads và đo lường (bài 58)'),
        ul([
          'Bật <code>spring.threads.virtual.enabled=true</code> ở profile riêng; thí nghiệm A/B bằng <code>hey</code>/<code>k6</code> trên một endpoint gọi isbn-service chậm và một endpoint chạm DB.',
          'Ghi bảng kết quả (thông lượng, p50/p95/p99, số luồng OS, lỗi) cho cả hai cấu hình, và <strong>chỉnh kích thước connection pool</strong> rồi đo lại; viết nhận xét về nút thắt mới xuất hiện.',
          'Dùng <code>@ConcurrencyLimit</code> để giới hạn gọi isbn-service và chứng minh giới hạn có hiệu lực.',
        ]),
        h3('G. Kiểm thử và vận hành'),
        ul([
          'Testcontainers: PostgreSQL, Redis, Kafka (<code>@ServiceConnection</code>); Awaitility cho test bất đồng bộ; WireMock cho dịch vụ ngoài.',
          'Test chứng minh: retry đúng số lần; consumer xử lý đúng một lần dù tin trùng; tin hỏng vào DLT; job không chạy hai lần khi có hai lần kích hoạt đồng thời.',
          '<code>compose.yaml</code> dựng đủ PostgreSQL, Redis, Kafka, Keycloak; README hướng dẫn chạy toàn bộ hệ thống và các kịch bản thử lỗi (tắt isbn-service, tắt Kafka, kill instance).',
        ]),

        h('3. Kiến trúc đề xuất'),
        code(J`
                        ┌──────────────┐  HTTP (RestClient, timeout, retry)   ┌──────────────┐
 Client ──REST/GraphQL─►│ Library API  │──────────────────────────────────────►│ isbn-service │
   ▲ SSE                │ (2 instance) │                                       └──────────────┘
   │                    └──────┬───────┘
   │                           │ AFTER_COMMIT: LoanEvent                ┌─────────────────────┐
   │                           ▼                                        │ notification-service │
   │                    [Kafka: loan-events]──────consumer idempotent──►│  + processed_events  │
   │                           │ └─► loan-events-dlt (tin hỏng)         └─────────────────────┘
   └──── SSE từ instance nào cũng nhận (qua Kafka / Redis Pub/Sub)
 PostgreSQL (dữ liệu + advisory lock)  ·  Redis (cache, rate limit)  ·  Keycloak (danh tính)
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'isbn-service giả, <code>IsbnLookup</code> với timeout, DTO mapping, test WireMock', '3 giờ'],
          ['2', 'Resilience: <code>@Retryable</code>, <code>@ConcurrencyLimit</code>, suy giảm có kiểm soát, test đếm lần gọi', '3 giờ'],
          ['3', 'Kafka: phát sự kiện sau commit, notification-service idempotent, DLT, Testcontainers', '5 giờ'],
          ['4', 'SSE + trang HTML; job nhắc hạn có khoá; job bổ sung metadata theo lô', '4 giờ'],
          ['5', 'GraphQL hoặc gRPC; test N+1 / grpcurl; bảo mật', '4 giờ'],
          ['6', 'Virtual threads: thí nghiệm A/B, chỉnh pool, báo cáo; README và kịch bản thử lỗi', '3 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Tắt isbn-service: tạo tài liệu vẫn thành công (suy giảm), không treo quá timeout, log rõ lý do; bật lại thì job bổ sung metadata chạy.',
          'isbn-service trả 503 hai lần rồi 200: đúng 3 lần gọi; trả 400: đúng 1 lần gọi (test chứng minh).',
          'Gửi cùng một <code>LoanEvent</code> hai lần: thông báo chỉ được tạo một lần; tin hỏng nằm ở DLT và luồng chính vẫn chạy.',
          'Chạy 2 instance của Library API: job nhắc hạn chỉ chạy ở một instance mỗi lần; SSE ở instance này nhận sự kiện sinh ra từ instance kia.',
          'Mọi chỗ gọi mạng đều có timeout; mọi consumer đều idempotent; mọi job có thể chạy lại an toàn.',
          'Bảng thí nghiệm tải có số liệu thật, có phân tích nút thắt connection pool; không có kết luận cảm tính.',
          'README mô tả đúng điểm yếu còn lại (khoảng trống giữa commit và gửi Kafka) và hướng khắc phục.',
        ]),
        h3('Mở rộng'),
        ul([
          'Cài <strong>outbox pattern</strong> thật (bảng <code>outbox</code> trong cùng transaction + tiến trình phát) và so sánh độ tin cậy (chuẩn bị bài 74).',
          'Thêm circuit breaker (Resilience4j) cho isbn-service và so sánh với retry + timeout.',
          'Dùng RabbitMQ cho hàng đợi "việc cần làm" (gửi email) song song với Kafka cho sự kiện; trình bày lựa chọn.',
          'Spring Batch nhập CSV 100.000 tài liệu với skip/retry và khởi động lại sau khi giết tiến trình.',
          'Quan sát bằng Micrometer/OpenTelemetry (chuẩn bị bài 61): trace đi xuyên qua HTTP và Kafka.',
        ]),
      ],
      summary: [
        'Bạn đã có một hệ thống nhiều thành phần giao tiếp chịu lỗi: HTTP có timeout/retry/bulkhead, Kafka với consumer idempotent và DLT, SSE, job nền an toàn nhiều instance, giao diện GraphQL/gRPC và virtual threads có số liệu đo.',
        'Bài học xuyên suốt: <strong>mạng thì hỏng, tin thì trùng, instance thì nhiều</strong>: thiết kế cho điều đó, rồi chứng minh bằng test.',
        'Giai đoạn 8 sẽ trang bị công cụ <strong>kiểm thử sâu và quan sát</strong> (metrics, tracing, logging tập trung, profiling) để bạn nhìn thấy và vận hành hệ thống này.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
