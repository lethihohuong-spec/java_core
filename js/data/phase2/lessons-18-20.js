(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 18 ───────────────────────── */
    18: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Phân biệt concurrency và parallelism; hiểu vì sao chương trình đa luồng dễ sai',
        'Tạo và điều khiển Thread; nhận diện race condition và sửa bằng synchronized, Atomic, Lock',
        'Dùng các tiện ích java.util.concurrent: ConcurrentHashMap, BlockingQueue, CountDownLatch, Semaphore',
        'Quản lý luồng bằng ExecutorService, chọn kích thước pool hợp lý',
        'Soạn pipeline bất đồng bộ với CompletableFuture: kết hợp, xử lý lỗi, timeout',
      ],
      blocks: [
        h('1. Vì sao cần đa luồng?'),
        p('<strong>Concurrency</strong> (đồng thời) là cấu trúc chương trình để nhiều việc cùng "tiến triển" xen kẽ. <strong>Parallelism</strong> (song song) là nhiều việc thật sự chạy cùng lúc trên nhiều nhân CPU. Server web cần concurrency vì phải phục vụ hàng nghìn request cùng lúc, mỗi request lại hay phải chờ database hay mạng.'),
        table(['Loại tác vụ', 'Nút thắt', 'Cách tăng tốc'], [
          ['CPU-bound (nén, mã hoá, tính toán)', 'Số nhân CPU', 'Song song hoá, số luồng ≈ số nhân'],
          ['I/O-bound (DB, HTTP, file)', 'Thời gian chờ', 'Nhiều tác vụ đồng thời; virtual threads rất hợp (bài 19)'],
        ]),
        note('Đa luồng không tự làm chương trình nhanh hơn. Nó thêm độ phức tạp, lỗi khó tái hiện và chi phí đồng bộ. Hãy đo trước khi tối ưu.'),

        h('2. Tạo và điều khiển Thread'),
        code(J`
Thread t = new Thread(() ->
    System.out.println("Chạy trong " + Thread.currentThread().getName()));
t.start();     // tạo luồng mới thực thi lambda
t.join();      // luồng gọi chờ t kết thúc
// t.run();    // SAI: chỉ là gọi method thường trên luồng hiện tại
`),
        p('Ngắt luồng là cơ chế <strong>hợp tác</strong>: <code>interrupt()</code> chỉ đặt cờ và đánh thức các lệnh đang chặn (<code>sleep</code>, <code>wait</code>, <code>take</code>…) bằng <code>InterruptedException</code>. Luồng phải tự kiểm tra và dừng.'),
        code(J`
Runnable worker = () -> {
    try {
        while (!Thread.currentThread().isInterrupted()) {
            doSomeWork();
            Thread.sleep(100);                    // ném InterruptedException khi bị ngắt
        }
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();       // khôi phục cờ ngắt rồi thoát
    }
};
`),
        warn('Đừng nuốt <code>InterruptedException</code> bằng <code>catch (…) {}</code>. Hoặc cho nó nổi lên, hoặc gọi lại <code>Thread.currentThread().interrupt()</code> để tầng trên còn biết luồng đã bị yêu cầu dừng.'),

        h('3. Race condition — lỗi kinh điển'),
        code(J`
class Counter {
    int n;
    void inc() { n++; }          // n++ = đọc, cộng, ghi: KHÔNG nguyên tử
}

var c = new Counter();
Runnable r = () -> { for (int i = 0; i < 100_000; i++) c.inc(); };
var t1 = new Thread(r);
var t2 = new Thread(r);
t1.start(); t2.start();
t1.join();  t2.join();
System.out.println(c.n);         // thường NHỎ HƠN 200000, và mỗi lần chạy một khác
`, { out: '137482   (kết quả thay đổi mỗi lần chạy)' }),
        p('Ba cách sửa, từ đơn giản đến linh hoạt:'),
        code(J`
// 1) synchronized: tại một thời điểm chỉ một luồng vào
class SafeCounter {
    private int n;
    synchronized void inc() { n++; }
    synchronized int get() { return n; }
}

// 2) Atomic: không khoá, dùng lệnh CPU compare-and-swap
AtomicInteger counter = new AtomicInteger();
counter.incrementAndGet();

// 3) Lock tường minh: thêm tryLock, timeout, ngắt được
ReentrantLock lock = new ReentrantLock();
lock.lock();
try {
    shared++;
} finally {
    lock.unlock();               // luôn mở khoá trong finally
}
`),
        tip('Muốn đếm có nhiều luồng ghi cực nhiều (thống kê, metrics)? Dùng <code>LongAdder</code>: nhanh hơn <code>AtomicLong</code> khi tranh chấp cao.'),
        p('<strong>Visibility:</strong> không đồng bộ, luồng này có thể không thấy giá trị luồng kia vừa ghi. <code>volatile</code> bảo đảm ghi/đọc thấy nhau nhưng <em>không</em> làm <code>n++</code> thành nguyên tử.'),
        code(J`
class Task {
    private volatile boolean running = true;     // không có volatile, vòng lặp có thể chạy mãi
    void stop() { running = false; }
    void loop() { while (running) { /* … */ } }
}
`),

        h('4. Tiện ích trong java.util.concurrent'),
        table(['Lớp', 'Dùng khi'], [
          ['<code>ConcurrentHashMap</code>', 'Map dùng chung nhiều luồng; có <code>merge</code>, <code>computeIfAbsent</code> nguyên tử'],
          ['<code>CopyOnWriteArrayList</code>', 'Đọc rất nhiều, ghi rất ít (danh sách listener)'],
          ['<code>BlockingQueue</code>', 'Producer-consumer: <code>put</code> chờ khi đầy, <code>take</code> chờ khi rỗng'],
          ['<code>CountDownLatch</code>', 'Chờ N sự kiện hoàn thành rồi mới tiếp tục'],
          ['<code>Semaphore</code>', 'Giới hạn số luồng cùng truy cập một tài nguyên'],
          ['<code>ReadWriteLock</code>', 'Nhiều người đọc cùng lúc, một người ghi độc quyền'],
        ]),
        code(J`
BlockingQueue<Integer> queue = new ArrayBlockingQueue<>(10);

Thread producer = new Thread(() -> {
    try {
        for (int i = 1; i <= 5; i++) queue.put(i);     // chờ nếu hàng đợi đầy
        queue.put(-1);                                  // tín hiệu kết thúc
    } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
});

Thread consumer = new Thread(() -> {
    try {
        for (int v; (v = queue.take()) != -1; ) {       // chờ nếu hàng đợi rỗng
            System.out.println("nhận " + v);
        }
    } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
});

producer.start();
consumer.start();
`, { title: 'Producer – Consumer' }),

        h('5. Deadlock'),
        p('Deadlock xảy ra khi các luồng giữ khoá và chờ khoá của nhau. Ví dụ: luồng A khoá <code>x</code> rồi xin <code>y</code>; luồng B khoá <code>y</code> rồi xin <code>x</code>.'),
        code(J`
// Luồng A                              // Luồng B
synchronized (x) {                      synchronized (y) {
    synchronized (y) { … }                  synchronized (x) { … }
}                                       }
// A giữ x chờ y; B giữ y chờ x → kẹt vĩnh viễn
`, { lang: 'text' }),
        ul([
          '<strong>Luôn lấy khoá theo cùng một thứ tự</strong> ở mọi nơi.',
          'Giữ khoá càng ngắn càng tốt; không gọi code lạ (callback) khi đang giữ khoá.',
          'Dùng <code>tryLock(timeout)</code> để bỏ cuộc thay vì chờ mãi.',
          'Khi nghi ngờ, chạy <code>jcmd &lt;pid&gt; Thread.print</code>: JVM sẽ báo "Found one Java-level deadlock".',
        ]),

        h('6. ExecutorService — đừng tự new Thread'),
        p('Tạo luồng thủ công tốn kém và khó kiểm soát. <code>ExecutorService</code> tách rời <em>việc cần làm</em> khỏi <em>cách chạy</em>.'),
        code(J`
void main() throws Exception {
    try (var pool = Executors.newFixedThreadPool(4)) {      // Java 19+: tự close() và chờ xong
        List<Future<Integer>> futures = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            int n = i;
            futures.add(pool.submit(() -> n * n));           // Callable trả giá trị
        }
        for (Future<Integer> f : futures) {
            System.out.println(f.get());                     // get() chặn; lỗi bọc trong ExecutionException
        }
    }
}
`, { out: '1\n4\n9\n16\n25' }),
        table(['Loại pool', 'Đặc điểm'], [
          ['<code>newFixedThreadPool(n)</code>', 'n luồng cố định; hàng đợi không giới hạn'],
          ['<code>newCachedThreadPool()</code>', 'Tạo luồng khi cần, không giới hạn (cẩn thận bùng nổ)'],
          ['<code>newScheduledThreadPool(n)</code>', 'Chạy trễ / định kỳ'],
          ['<code>newVirtualThreadPerTaskExecutor()</code>', 'Mỗi tác vụ một virtual thread (bài 19)'],
        ]),
        warn('<strong>Kích thước pool:</strong> tác vụ CPU-bound thì ≈ số nhân (<code>Runtime.getRuntime().availableProcessors()</code>). Tác vụ I/O-bound cần nhiều hơn (hoặc dùng virtual thread). Pool với hàng đợi vô hạn có thể tích tụ hàng triệu tác vụ và làm hết bộ nhớ.'),

        h('7. CompletableFuture — ghép các bước bất đồng bộ'),
        p('<code>Future</code> chỉ cho bạn "chờ rồi lấy". <code>CompletableFuture</code> cho phép <strong>nối tiếp</strong> các bước, kết hợp nhiều kết quả và xử lý lỗi mà không phải chặn.'),
        code(J`
CompletableFuture<User> user = CompletableFuture.supplyAsync(() -> userService.find(id));
CompletableFuture<List<Order>> orders = CompletableFuture.supplyAsync(() -> orderService.findBy(id));

CompletableFuture<String> page = user
    .thenCombine(orders, (u, o) -> render(u, o))            // chờ cả hai rồi ghép
    .orTimeout(2, TimeUnit.SECONDS)                         // quá 2 giây → TimeoutException
    .exceptionally(ex -> "Trang tạm thời lỗi: " + ex.getMessage());   // giá trị dự phòng

String html = page.join();                                  // chỉ chặn ở biên ngoài cùng
`),
        table(['Method', 'Ý nghĩa'], [
          ['<code>thenApply(fn)</code>', 'Biến đổi kết quả (đồng bộ), giống <code>map</code>'],
          ['<code>thenCompose(fn)</code>', 'fn trả về một CompletableFuture khác, giống <code>flatMap</code>'],
          ['<code>thenCombine(other, fn)</code>', 'Ghép kết quả của hai future độc lập'],
          ['<code>thenAccept(consumer)</code>', 'Dùng kết quả, không trả về gì'],
          ['<code>allOf(...)</code> / <code>anyOf(...)</code>', 'Chờ tất cả / chờ cái đầu tiên xong'],
          ['<code>exceptionally</code> / <code>handle</code>', 'Bắt lỗi / xử lý cả thành công lẫn lỗi'],
          ['<code>orTimeout</code> / <code>completeOnTimeout</code>', 'Hết hạn thì lỗi / dùng giá trị mặc định'],
        ]),
        code(J`
List<CompletableFuture<Integer>> tasks = urls.stream()
    .map(u -> CompletableFuture.supplyAsync(() -> fetchLength(u), executor))
    .toList();

CompletableFuture.allOf(tasks.toArray(CompletableFuture[]::new)).join();
int total = tasks.stream().mapToInt(CompletableFuture::join).sum();
`),
        warn('<code>supplyAsync</code> không truyền executor sẽ dùng <code>ForkJoinPool.commonPool()</code>, dùng chung toàn JVM và có ít luồng. Tác vụ chặn I/O nên truyền executor riêng. Lỗi trong chuỗi bị "nuốt" nếu bạn không <code>join/get</code> hoặc gắn <code>exceptionally</code>.'),
        note('Liên hệ Spring: mỗi request web chạy trên một luồng của Tomcat; <code>@Async</code> đẩy việc sang một <code>TaskExecutor</code>; <code>@Scheduled</code> chạy trên pool lập lịch. Ở giai đoạn 7 bạn sẽ thấy virtual threads thay thế nhu cầu viết nhiều code bất đồng bộ này.'),
      ],
      summary: [
        'Race condition xảy ra khi nhiều luồng ghi dữ liệu chung; sửa bằng <code>synchronized</code>, Atomic, Lock hoặc cấu trúc bất biến.',
        'Dùng <code>ExecutorService</code> thay cho <code>new Thread</code>; pool phải có kích thước hợp lý.',
        'Luôn xử lý <code>InterruptedException</code> đúng cách.',
        '<code>CompletableFuture</code> để ghép tác vụ bất đồng bộ; luôn gắn xử lý lỗi và timeout.',
      ],
      exercises: [
        { title: 'Chứng minh race condition', desc: 'Chạy ví dụ <code>Counter</code> 10 lần và ghi lại kết quả. Sau đó sửa bằng ba cách (<code>synchronized</code>, <code>AtomicInteger</code>, <code>LongAdder</code>) và so sánh thời gian với 8 luồng, mỗi luồng 1 triệu lần tăng.', hint: 'Dùng <code>System.nanoTime()</code>; nhớ <code>join()</code> tất cả luồng trước khi in kết quả.' },
        { title: 'Producer – Consumer nhiều luồng', desc: 'Mở rộng ví dụ thành 2 producer và 3 consumer. Dùng "poison pill" hoặc <code>CountDownLatch</code> để kết thúc sạch sẽ, in tổng số phần tử đã xử lý.', hint: 'Với nhiều consumer, mỗi consumer cần nhận một poison pill riêng.' },
        { title: 'Tạo deadlock rồi gỡ', desc: 'Cố tình viết chương trình deadlock hai khoá, dùng <code>jcmd Thread.print</code> xác nhận, rồi sửa bằng thứ tự khoá nhất quán.', hint: 'Dùng <code>Thread.sleep(50)</code> giữa hai lần khoá để deadlock dễ xảy ra.' },
        { title: 'Tổng hợp trang từ 3 nguồn', desc: 'Giả lập 3 service chậm (<code>Thread.sleep</code> 300–800 ms). Dùng <code>CompletableFuture</code> gọi song song, ghép kết quả, có timeout 1 giây và giá trị mặc định khi một nguồn lỗi.', hint: '<code>completeOnTimeout</code> cho từng nguồn, <code>thenCombine</code> hai lần hoặc <code>allOf</code>.' },
      ],
      quiz: [
        { q: 'Vì sao <code>count++</code> trên biến <code>int</code> dùng chung không an toàn?', options: ['Vì int quá nhỏ', 'Vì nó gồm ba bước đọc–cộng–ghi và các luồng có thể xen vào giữa', 'Vì Java không hỗ trợ ++', 'Vì cần khai báo static'], answer: 1, explain: 'Hai luồng cùng đọc giá trị cũ, cùng cộng 1 và cùng ghi lại, nên một lần tăng bị mất.' },
        { q: '<code>volatile</code> bảo đảm điều gì?', options: ['Phép <code>n++</code> nguyên tử', 'Luồng khác nhìn thấy giá trị mới nhất vừa được ghi', 'Chỉ một luồng được truy cập biến', 'Biến được lưu trên đĩa'], answer: 1, explain: '<code>volatile</code> bảo đảm tính nhìn thấy (visibility) và thứ tự, không bảo đảm tính nguyên tử của chuỗi thao tác.' },
        { q: 'Khi bắt <code>InterruptedException</code> mà bạn không thể ném tiếp, nên làm gì?', options: ['Bỏ qua', 'In ra stack trace rồi tiếp tục', 'Gọi <code>Thread.currentThread().interrupt()</code> để khôi phục cờ ngắt', 'Gọi <code>System.exit(1)</code>'], answer: 2, explain: 'Khi ném exception, cờ ngắt bị xoá. Khôi phục cờ để code ở tầng trên vẫn nhận ra yêu cầu dừng.' },
        { q: 'Khác nhau giữa <code>thenApply</code> và <code>thenCompose</code>?', options: ['Không khác', '<code>thenCompose</code> dùng khi hàm biến đổi trả về một CompletableFuture khác (giống flatMap)', '<code>thenApply</code> chạy bất đồng bộ còn thenCompose thì không', '<code>thenCompose</code> chỉ dùng được với exception'], answer: 1, explain: 'Dùng <code>thenApply</code> với hàm trả về giá trị thường. Nếu hàm trả về CompletableFuture, dùng <code>thenCompose</code> để tránh bị lồng <code>CompletableFuture&lt;CompletableFuture&lt;T&gt;&gt;</code>.' },
      ],
    },

    /* ───────────────────────── BÀI 19 ───────────────────────── */
    19: {
      time: '90 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vì sao luồng truyền thống (platform thread) không mở rộng được và virtual thread giải quyết ra sao',
        'Tạo virtual thread bằng các API chuẩn; dùng newVirtualThreadPerTaskExecutor',
        'Nắm các quy tắc sử dụng: không pool, giới hạn bằng Semaphore, cẩn thận ThreadLocal và pinning',
        'Biết khi nào nên và không nên dùng; bật virtual threads trong Spring Boot',
      ],
      blocks: [
        h('1. Vấn đề của luồng truyền thống'),
        p('Mỗi <em>platform thread</em> ánh xạ 1-1 sang một luồng của hệ điều hành, tốn khoảng 1 MB stack và chi phí chuyển ngữ cảnh. Một máy thường chỉ chạy được vài nghìn luồng. Mô hình "mỗi request một luồng" đơn giản và dễ debug, nhưng khi luồng phần lớn thời gian chỉ <strong>chờ</strong> (DB, HTTP), chúng chiếm tài nguyên mà không làm gì.'),
        p('Lối thoát cũ là lập trình bất đồng bộ/reactive: hiệu quả nhưng code khó đọc, khó debug, stack trace vô nghĩa. <strong>Virtual thread</strong> (Project Loom, chính thức từ Java 21) cho phép giữ nguyên phong cách code đồng bộ mà vẫn mở rộng tới hàng trăm nghìn tác vụ đồng thời.'),

        h('2. Virtual thread hoạt động thế nào'),
        code(J`
Virtual thread  ──mount──►  Carrier thread (platform thread trong ForkJoinPool, ≈ số nhân CPU)
     │                                │
     │  gặp lệnh chặn (sleep, I/O…)   │
     └──unmount (lưu stack vào heap)──┘   → carrier được dùng cho virtual thread khác
`, { lang: 'text' }),
        ul([
          'Virtual thread rất rẻ: tạo triệu cái vẫn được; stack lưu trên heap và tăng giảm theo nhu cầu.',
          'Khi gặp thao tác chặn (đa số API I/O của JDK), JVM <strong>tháo</strong> virtual thread khỏi carrier để carrier làm việc khác, rồi gắn lại khi sẵn sàng.',
          'Với code của bạn, nó vẫn là <code>Thread</code> bình thường: cùng API, cùng cách debug.',
        ]),
        table(['', 'Platform thread', 'Virtual thread'], [
          ['Chi phí tạo', 'Cao (OS thread, ~1 MB)', 'Rất thấp (vài KB, trên heap)'],
          ['Số lượng khả thi', 'Hàng nghìn', 'Hàng triệu'],
          ['Lập lịch', 'Hệ điều hành', 'JVM (ForkJoinPool)'],
          ['Pool', 'Nên pool để tái sử dụng', '<strong>Không pool</strong>, tạo mới cho mỗi tác vụ'],
          ['Phù hợp', 'CPU-bound, tác vụ dài', 'I/O-bound, số tác vụ đồng thời rất lớn'],
        ]),

        h('3. Cách tạo'),
        code(J`
// Cách 1: chạy ngay
Thread vt = Thread.startVirtualThread(() -> System.out.println("xin chào từ virtual thread"));
vt.join();

// Cách 2: builder, có đặt tên
Thread named = Thread.ofVirtual().name("worker-", 1).start(() -> doWork());

// Cách 3 (khuyến nghị): executor mỗi tác vụ một virtual thread
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    IntStream.range(0, 100_000).forEach(i ->
        executor.submit(() -> {
            Thread.sleep(Duration.ofSeconds(1));      // chặn nhưng không giữ carrier
            return i;
        }));
}   // close() chờ mọi tác vụ xong

Thread.currentThread().isVirtual();                   // kiểm tra
`),
        p('100.000 tác vụ, mỗi tác vụ ngủ 1 giây, tổng cộng chạy khoảng <strong>1–2 giây</strong> trên virtual thread. Với pool 200 platform thread, cùng việc đó mất khoảng <strong>500 giây</strong>. Đây là điểm mạnh của virtual thread.'),
        tip('Muốn thấy tận mắt, hãy tự đo: viết cùng đoạn trên với <code>newFixedThreadPool(200)</code> và <code>newVirtualThreadPerTaskExecutor()</code>, in <code>Duration.between(start, Instant.now())</code>.'),

        h('4. Quy tắc sử dụng'),
        ol([
          '<strong>Không pool virtual thread.</strong> Chúng rẻ để tạo và dùng một lần; pool làm mất ý nghĩa.',
          '<strong>Một tác vụ một virtual thread</strong>, kể cả khi phải làm nhiều việc nhỏ.',
          '<strong>Giới hạn tài nguyên khác bằng <code>Semaphore</code></strong>, không bằng kích thước pool luồng. Ví dụ chỉ cho phép 20 kết nối đồng thời tới một API ngoài.',
          '<strong>Hạn chế <code>ThreadLocal</code> lớn hoặc nặng</strong>: hàng triệu luồng nghĩa là hàng triệu bản sao. Ưu tiên <code>ScopedValue</code> (bài 20).',
          '<strong>Không dùng cho CPU-bound.</strong> Việc tính toán thuần tuý không nhanh hơn, vì số nhân CPU vẫn là giới hạn.',
        ]),
        code(J`
Semaphore limit = new Semaphore(20);       // tối đa 20 cuộc gọi đồng thời

try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (String url : urls) {
        executor.submit(() -> {
            limit.acquire();
            try {
                return httpClient.send(request(url), HttpResponse.BodyHandlers.ofString());
            } finally {
                limit.release();
            }
        });
    }
}
`, { title: 'Giới hạn đồng thời bằng Semaphore' }),

        h('5. Pinning — cái bẫy cần biết'),
        p('Khi virtual thread bị <strong>ghim</strong> (pinned) vào carrier, nó không thể tháo ra khi chặn, và carrier bị giữ. Từ Java 24 (<code>JEP 491</code>), <code>synchronized</code> không còn gây pinning trong hầu hết trường hợp, nên khuyến nghị cũ "thay synchronized bằng ReentrantLock" không còn cấp bách. Pinning vẫn có thể xảy ra khi đang chạy <strong>native method / foreign function</strong>.'),
        note('Cách phát hiện: sự kiện JFR <code>jdk.VirtualThreadPinned</code> (xem bài 63). Cách phòng: giữ khoá ngắn, tránh gọi thư viện native chặn lâu.'),

        h('6. Khi nào dùng, khi nào không'),
        table(['Tình huống', 'Nên dùng virtual thread?'], [
          ['Web server thread-per-request, gọi DB/HTTP nhiều', 'Có, lợi ích lớn nhất'],
          ['Gọi nhiều API ngoài song song', 'Có'],
          ['Xử lý ảnh, mã hoá, tính toán nặng', 'Không: dùng pool cỡ bằng số nhân'],
          ['Cần giới hạn đồng thời nghiêm ngặt', 'Có, nhưng bằng <code>Semaphore</code>'],
          ['Lập trình reactive đã chạy tốt', 'Không cần đổi vội'],
        ]),

        h('7. Virtual thread trong Spring Boot'),
        code(J`
# application.properties
spring.threads.virtual.enabled=true
`, { lang: 'bash', title: 'Bật virtual threads' }),
        p('Với cấu hình này, Spring Boot cho Tomcat/Jetty xử lý mỗi request bằng virtual thread và dùng virtual thread cho các executor ứng dụng (<code>@Async</code>, <code>@Scheduled</code>…). Bạn vẫn viết code đồng bộ quen thuộc.'),
        warn('Virtual thread không làm database nhanh hơn. Khi hàng chục nghìn request cùng đòi kết nối, <strong>connection pool (HikariCP) vẫn là nút thắt</strong>. Hãy chỉnh kích thước pool và đặt timeout cho phù hợp. Chi tiết ở giai đoạn 7 (bài 58).'),
      ],
      summary: [
        'Virtual thread: rẻ, hàng triệu cái, JVM lập lịch, tháo ra khi chặn.',
        'Không pool; một tác vụ một luồng; giới hạn bằng Semaphore.',
        'Dành cho I/O-bound; không giúp CPU-bound.',
        'Java 24+ bớt lo pinning với <code>synchronized</code>; vẫn cần lưu ý native code.',
        'Spring Boot: <code>spring.threads.virtual.enabled=true</code>.',
      ],
      exercises: [
        { title: 'So sánh hiệu năng', desc: 'Chạy 10.000 tác vụ, mỗi tác vụ <code>Thread.sleep(500ms)</code>, trên (a) <code>newFixedThreadPool(100)</code>, (b) <code>newVirtualThreadPerTaskExecutor()</code>. In thời gian và giải thích sự chênh lệch.', hint: 'Lý thuyết: (a) ≈ 10.000 / 100 × 0,5 s = 50 s; (b) ≈ 0,5–1 s.' },
        { title: 'Giới hạn đồng thời', desc: 'Giả lập một API chỉ chịu được 5 cuộc gọi đồng thời. Chạy 1.000 tác vụ trên virtual thread nhưng dùng <code>Semaphore(5)</code>; in số cuộc gọi đồng thời cao nhất đã quan sát.', hint: 'Dùng <code>AtomicInteger</code> tăng khi vào và giảm khi ra, cập nhật <code>max</code>.' },
        { title: 'Phát hiện tên luồng', desc: 'In <code>Thread.currentThread()</code> từ trong 20 tác vụ virtual và quan sát tên carrier (<code>ForkJoinPool-1-worker-N</code>). Có bao nhiêu carrier khác nhau? Vì sao?', hint: 'Số carrier ≈ số nhân CPU; có thể chỉnh bằng <code>-Djdk.virtualThreadScheduler.parallelism=N</code>.' },
      ],
      quiz: [
        { q: 'Điều nào đúng về virtual thread?', options: ['Cần pool để tái sử dụng', 'Nên tạo mới cho mỗi tác vụ và không pool', 'Chỉ chạy được trên Linux', 'Luôn nhanh hơn platform thread với tác vụ CPU-bound'], answer: 1, explain: 'Virtual thread rẻ để tạo, nên dùng một lần cho mỗi tác vụ; pool không có ý nghĩa.' },
        { q: 'Cách đúng để giới hạn 20 cuộc gọi đồng thời tới một API khi dùng virtual thread?', options: ['Giới hạn số virtual thread được tạo', 'Dùng <code>Semaphore(20)</code>', 'Dùng <code>newFixedThreadPool(20)</code> chứa virtual thread', 'Không thể giới hạn'], answer: 1, explain: 'Hạn chế tài nguyên khác bằng <code>Semaphore</code>, để virtual thread vẫn rẻ và đơn giản.' },
        { q: 'Vì sao bật virtual threads trong Spring Boot chưa chắc làm ứng dụng nhanh hơn?', options: ['Vì Spring không hỗ trợ', 'Vì connection pool hay database vẫn có thể là nút thắt', 'Vì virtual thread không chạy được I/O', 'Vì Tomcat không dùng được'], answer: 1, explain: 'Virtual thread giúp bạn có nhiều tác vụ chờ đồng thời, nhưng tài nguyên phía sau (DB, HTTP) vẫn có giới hạn.' },
      ],
    },

    /* ───────────────────────── BÀI 20 ───────────────────────── */
    20: {
      time: '90 phút', level: 'Nâng cao',
      goals: [
        'Hiểu hạn chế của ThreadLocal và dùng ScopedValue (chính thức ở Java 25) để thay thế',
        'Hiểu nguyên lý structured concurrency: các tác vụ con phải kết thúc trong phạm vi tác vụ cha',
        'Dùng StructuredTaskScope (preview ở Java 25) với các Joiner, timeout',
        'Biết cách biên dịch/chạy tính năng preview và rủi ro khi dùng trong sản phẩm',
      ],
      blocks: [
        h('1. Vấn đề của ThreadLocal'),
        p('<code>ThreadLocal</code> lưu dữ liệu riêng cho mỗi luồng (ví dụ user hiện tại, trace id). Nhưng nó có nhược điểm:'),
        ul([
          '<strong>Khả biến</strong> bất kỳ lúc nào, ở bất kỳ đâu, khó suy luận.',
          '<strong>Vòng đời không giới hạn</strong>: quên <code>remove()</code> trong thread pool sẽ rò rỉ dữ liệu sang request khác.',
          '<strong>Tốn kém</strong> với hàng triệu virtual thread vì mỗi luồng giữ bản sao riêng; kế thừa sang luồng con phải sao chép.',
        ]),

        h('2. ScopedValue (chính thức ở Java 25)'),
        p('<code>ScopedValue</code> (<code>JEP 506</code>) là giá trị <strong>bất biến</strong>, chỉ tồn tại trong phạm vi một lời gọi và tự biến mất khi ra khỏi phạm vi.'),
        code(J`
static final ScopedValue<String> USER = ScopedValue.newInstance();

void handleRequest(String userId) {
    ScopedValue.where(USER, userId).run(() -> {
        service();                          // mọi code gọi từ đây đều đọc được USER
    });                                     // ra khỏi đây USER không còn gắn nữa
}

void service() { repository(); }

void repository() {
    System.out.println("Truy vấn thay mặt " + USER.get());     // không cần truyền tham số
}
`),
        p('Gắn lại giá trị trong phạm vi lồng nhau chỉ có hiệu lực bên trong, không "rò" ra ngoài:'),
        code(J`
ScopedValue.where(USER, "an").run(() -> {
    System.out.println(USER.get());                              // an
    ScopedValue.where(USER, "binh").run(() ->
        System.out.println(USER.get()));                         // binh
    System.out.println(USER.get());                              // an (đã khôi phục)
});

USER.isBound();                                                  // false ngoài phạm vi
USER.orElse("khách");                                            // giá trị dự phòng
`, { out: 'an\nbinh\nan' }),
        table(['', 'ThreadLocal', 'ScopedValue'], [
          ['Khả biến', 'Có (<code>set</code> bất cứ lúc nào)', 'Không, chỉ gắn lại ở phạm vi con'],
          ['Vòng đời', 'Đến khi <code>remove()</code>/luồng chết', 'Giới hạn bởi lời gọi <code>run/call</code>'],
          ['Chi phí với nhiều virtual thread', 'Cao', 'Thấp'],
          ['Truyền sang luồng con', 'Sao chép (InheritableThreadLocal)', 'Tự động với <code>StructuredTaskScope</code>'],
        ]),

        h('3. Structured concurrency — ý tưởng'),
        p('Với <code>ExecutorService</code>, nếu một tác vụ con lỗi thì các tác vụ còn lại vẫn chạy tiếp (rò rỉ luồng), và nếu tác vụ cha bị hủy, tác vụ con không biết. Structured concurrency áp dụng nguyên tắc như khối <code>try</code>: <strong>mọi tác vụ con phải kết thúc trước khi phạm vi của tác vụ cha kết thúc</strong>.'),
        code(J`
Không có cấu trúc:                    Có cấu trúc:
  cha ─► fork A                         ┌─ cha ─────────────────┐
     └─► fork B   (A, B có thể          │   ├─ A                │
                  sống lâu hơn cha)     │   └─ B                │
                                        └─ A, B xong rồi cha mới thoát
`, { lang: 'text' }),
        warn('<strong>Preview ở Java 25.</strong> <code>StructuredTaskScope</code> là API preview (JEP 505, lần preview thứ 5) và API đã thay đổi so với các bản trước. Cần cờ <code>--enable-preview</code>, và có thể còn đổi ở bản sau. Dùng để học và thử nghiệm; đừng đặt vào thư viện/sản phẩm cần ổn định lâu dài.'),
        code(J`
javac --release 25 --enable-preview Demo.java
java --enable-preview Demo

# hoặc chạy trực tiếp file nguồn
java --enable-preview --source 25 Demo.java
`, { lang: 'bash', title: 'Biên dịch và chạy tính năng preview' }),

        h('4. Dùng StructuredTaskScope'),
        code(J`
record Page(User user, List<Order> orders) { }

Page loadPage(long id) throws InterruptedException {
    try (var scope = StructuredTaskScope.open()) {                  // mặc định: tất cả phải thành công
        var user   = scope.fork(() -> userService.find(id));
        var orders = scope.fork(() -> orderService.findBy(id));

        scope.join();                                               // chờ hai tác vụ; một cái lỗi → huỷ cái còn lại và ném exception
        return new Page(user.get(), orders.get());                  // get() sau join
    }
}
`),
        p('Điểm khác biệt so với <code>CompletableFuture</code>: bạn viết <strong>code tuần tự đọc từ trên xuống</strong>, lỗi lan truyền đúng chỗ, huỷ tự động, và <em>thread dump</em> hiển thị quan hệ cha–con. Tác vụ con chạy bằng virtual thread nên rất rẻ.'),
        p('Chiến lược chờ được chọn bằng <code>Joiner</code>:'),
        table(['Joiner', 'Hành vi'], [
          ['<code>awaitAllSuccessfulOrThrow()</code> (mặc định)', 'Chờ tất cả thành công; một cái lỗi → huỷ phần còn lại và ném lỗi'],
          ['<code>anySuccessfulResultOrThrow()</code>', 'Lấy kết quả thành công đầu tiên, huỷ phần còn lại (hợp với "gọi nhiều mirror, ai trả lời trước thắng")'],
          ['<code>awaitAll()</code>', 'Chờ hết, bỏ qua lỗi; bạn tự xem từng subtask'],
        ]),
        code(J`
// Gọi 3 máy chủ bản sao, lấy kết quả nhanh nhất, tối đa chờ 2 giây
String fastest;
try (var scope = StructuredTaskScope.open(
        StructuredTaskScope.Joiner.<String>anySuccessfulResultOrThrow(),
        cfg -> cfg.withTimeout(Duration.ofSeconds(2)))) {

    for (String host : List.of("a.example", "b.example", "c.example")) {
        scope.fork(() -> fetchFrom(host));
    }
    fastest = scope.join();              // với Joiner này, join() trả về kết quả
}
`),
        tip('Các tác vụ con kế thừa <code>ScopedValue</code> của tác vụ cha. Vì vậy hai tính năng này sinh ra để dùng cùng nhau: truyền ngữ cảnh (user, trace id) xuống mọi tác vụ con mà không cần tham số hay <code>ThreadLocal</code>.'),

        h('5. Chọn công cụ nào?'),
        table(['Nhu cầu', 'Lựa chọn'], [
          ['Một tác vụ độc lập, "bắn rồi quên"', '<code>ExecutorService</code> / virtual thread'],
          ['Chia việc thành các tác vụ con rồi gộp kết quả, cần huỷ/lỗi đúng chuẩn', '<code>StructuredTaskScope</code> (preview) hoặc <code>invokeAll/invokeAny</code> nếu cần ổn định'],
          ['Pipeline bất đồng bộ phức tạp, nhiều bước phụ thuộc', '<code>CompletableFuture</code>'],
          ['Truyền ngữ cảnh chỉ đọc xuống call stack', '<code>ScopedValue</code>'],
        ]),
      ],
      summary: [
        '<code>ScopedValue</code> (chính thức Java 25): ngữ cảnh bất biến, vòng đời gắn với phạm vi; thay thế hợp lý cho ThreadLocal.',
        'Structured concurrency: tác vụ con không sống lâu hơn tác vụ cha; lỗi và huỷ lan truyền đúng.',
        '<code>StructuredTaskScope</code> vẫn là preview ở Java 25: cần <code>--enable-preview</code>, API có thể đổi.',
      ],
      exercises: [
        { title: 'Context xuyên tầng', desc: 'Dùng <code>ScopedValue</code> truyền <code>requestId</code> qua 3 tầng (controller → service → repository) và in log kèm requestId mà không truyền tham số. Thử xử lý hai request song song.', hint: 'Dùng <code>ScopedValue.where(REQUEST_ID, id).run(...)</code> ở nơi nhận request.' },
        { title: 'Tổng hợp dữ liệu có cấu trúc', desc: 'Viết lại bài "tổng hợp trang từ 3 nguồn" của bài 18 bằng <code>StructuredTaskScope</code>. Cho một nguồn ném lỗi và quan sát các nguồn còn lại bị huỷ.', hint: 'Nhớ cờ <code>--enable-preview</code>; in <code>Thread.currentThread().isInterrupted()</code> trong tác vụ ngủ để thấy việc huỷ.' },
        { title: 'Đua mirror', desc: 'Giả lập 3 mirror có độ trễ ngẫu nhiên 100–900 ms. Dùng <code>anySuccessfulResultOrThrow</code> để lấy kết quả của mirror nhanh nhất và đo tổng thời gian.', hint: 'Kết quả mong đợi gần bằng độ trễ nhỏ nhất, không phải tổng.' },
      ],
      quiz: [
        { q: 'Điểm khác biệt lớn nhất giữa <code>ScopedValue</code> và <code>ThreadLocal</code>?', options: ['ScopedValue nhanh hơn trong mọi trường hợp', 'ScopedValue bất biến và chỉ tồn tại trong phạm vi lời gọi', 'ScopedValue chỉ dùng được với virtual thread', 'Không có khác biệt'], answer: 1, explain: 'ScopedValue được gắn khi vào phạm vi và tự gỡ khi ra, không thể đổi tuỳ ý như ThreadLocal.' },
        { q: 'Nguyên tắc cốt lõi của structured concurrency?', options: ['Mọi tác vụ phải chạy song song', 'Tác vụ con phải kết thúc trong phạm vi tác vụ cha', 'Không được dùng exception', 'Chỉ dùng một luồng'], answer: 1, explain: 'Giống khối try: khi thoát khỏi phạm vi, mọi tác vụ con đã xong hoặc đã bị huỷ.' },
        { q: 'Để dùng <code>StructuredTaskScope</code> ở Java 25 bạn phải?', options: ['Không cần gì thêm', 'Thêm <code>--enable-preview</code> khi biên dịch và chạy', 'Cài thêm thư viện Maven', 'Dùng JDK bản 21'], answer: 1, explain: 'Đây là API preview ở Java 25; phải bật cờ preview và biên dịch với <code>--release 25</code>.' },
      ],
    },

  });
})();
