(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 21 ───────────────────────── */
    21: {
      time: '100 phút', level: 'Nâng cao',
      goals: [
        'Mô tả các vùng nhớ của JVM: stack, heap, metaspace và vai trò của từng vùng',
        'Hiểu cách GC hoạt động và chọn bộ thu gom (G1, ZGC, Shenandoah) theo yêu cầu',
        'Biết các cờ JVM thiết yếu và đọc được log GC',
        'Hiểu Java Memory Model: happens-before, volatile, final',
        'Nhận biết và điều tra rò rỉ bộ nhớ; biết compact object headers của Java 25',
      ],
      blocks: [
        h('1. Các vùng nhớ của JVM'),
        code(J`
┌──────────────────────── Tiến trình JVM ────────────────────────┐
│  Heap (dùng chung)              Metaspace (native memory)       │
│  ├─ Young: Eden, Survivor       └─ Metadata của class, method   │
│  └─ Old (Tenured)                                               │
│                                                                 │
│  Stack luồng 1   Stack luồng 2   …     Code cache (JIT)         │
│  └─ frame method   └─ frame method     Direct memory (NIO)      │
└─────────────────────────────────────────────────────────────────┘
`, { lang: 'text' }),
        table(['Vùng', 'Chứa gì', 'Lỗi điển hình'], [
          ['<strong>Stack</strong> (mỗi luồng một cái)', 'Frame của mỗi lời gọi method: biến cục bộ, tham chiếu', '<code>StackOverflowError</code> (đệ quy không điểm dừng)'],
          ['<strong>Heap</strong> (dùng chung)', 'Mọi object và mảng; GC quản lý', '<code>OutOfMemoryError: Java heap space</code>'],
          ['<strong>Metaspace</strong>', 'Thông tin class đã nạp', '<code>OutOfMemoryError: Metaspace</code> (rò rỉ classloader)'],
          ['Direct memory', 'Buffer ngoài heap (NIO, Netty)', '<code>OutOfMemoryError: Direct buffer memory</code>'],
        ]),
        code(J`
void process() {
    int count = 5;                       // stack: giá trị nguyên thủy
    String name = "An";                  // stack: tham chiếu; object "An" nằm ở heap
    var list = new ArrayList<String>();  // stack: tham chiếu; ArrayList và mảng bên trong ở heap
}   // frame bị bỏ; object nào không còn ai tham chiếu thì đủ điều kiện để GC dọn
`),

        h('2. Garbage Collection'),
        p('GC xác định object nào "còn với tới được" (reachable) từ các <em>GC root</em> (biến trên stack, biến static, …); phần còn lại là rác và bị thu hồi. Giả thuyết chính: <strong>hầu hết object chết rất trẻ</strong>, nên heap chia thành vùng trẻ (dọn thường xuyên, rẻ) và vùng già (dọn hiếm).'),
        table(['Bộ thu gom', 'Mục tiêu', 'Ghi chú'], [
          ['<strong>G1</strong> (mặc định)', 'Cân bằng thông lượng và độ trễ', 'Chia heap thành nhiều region, dọn theo mức lời nhiều nhất; lựa chọn tốt cho đa số ứng dụng'],
          ['<strong>ZGC</strong>', 'Độ trễ rất thấp (tạm dừng dưới vài ms) dù heap hàng trăm GB', 'Generational ZGC là mặc định của ZGC; phù hợp dịch vụ nhạy với độ trễ'],
          ['<strong>Shenandoah</strong>', 'Tạm dừng ngắn, độc lập kích thước heap', 'Chế độ generational đã thành tính năng chính thức ở Java 25'],
          ['<strong>Parallel</strong>', 'Thông lượng tối đa', 'Tác vụ batch, chấp nhận tạm dừng dài'],
          ['<strong>Serial</strong>', 'Đơn giản, ít tài nguyên', 'Máy rất nhỏ, container 1 nhân'],
        ]),
        note('Thời gian "tạm dừng" (stop-the-world) là lúc mọi luồng ứng dụng phải dừng để GC làm việc. Với API cần p99 thấp, đây là chỉ số quan trọng cần đo.'),

        h('3. Cờ JVM thiết yếu'),
        code(J`
java -Xms512m -Xmx512m              # heap khởi đầu = tối đa: tránh co giãn, dễ đoán hơn
     -XX:+UseZGC                    # chọn bộ thu gom (mặc định là G1)
     -XX:MaxRAMPercentage=75        # trong container: dùng tối đa 75% RAM của container
     -Xlog:gc*:file=gc.log          # ghi log GC
     -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=./dumps   # tự dump khi hết bộ nhớ
     -jar app.jar
`, { lang: 'bash', title: 'Ví dụ cấu hình' }),
        tip('Trong container, hãy dùng <code>-XX:MaxRAMPercentage</code> thay vì <code>-Xmx</code> cứng, để heap tự co giãn theo giới hạn RAM của pod (bài 67). Đừng đặt 100%: JVM còn cần metaspace, stack, direct memory.'),
        p('Log GC mẫu (<code>-Xlog:gc</code>):'),
        code(J`
[2.113s][info][gc] GC(12) Pause Young (Normal) (G1 Evacuation Pause) 210M->68M(512M) 6.412ms
[8.940s][info][gc] GC(31) Pause Young (Concurrent Start) 380M->190M(512M) 11.8ms
`, { lang: 'text' }),
        p('Cách đọc: loại GC, nguyên nhân, <em>heap trước → sau (tổng)</em> và <em>thời gian tạm dừng</em>. Nếu "sau GC" cứ tăng dần qua các lần dọn, bạn đang có rò rỉ.'),

        h('4. Compact object headers (Java 25)'),
        p('Mỗi object Java mang một <em>header</em> chứa thông tin cho JVM. Trên JVM 64-bit thường là 12–16 byte. <code>JEP 519</code> (tính năng chính thức ở Java 25) thu gọn header còn <strong>8 byte</strong>, nên các object nhỏ (rất nhiều trong ứng dụng thực tế) chiếm ít bộ nhớ hơn, heap nhỏ gọn, ít áp lực lên GC và cache CPU.'),
        code(J`
java -XX:+UseCompactObjectHeaders -jar app.jar
`, { lang: 'bash' }),
        note('Ở Java 25 tính năng này <strong>tắt theo mặc định</strong>; bạn bật bằng cờ trên rồi đo thực tế. Mức tiết kiệm phụ thuộc kiểu dữ liệu của ứng dụng (nhiều object nhỏ thì lợi nhiều).'),

        h('5. Java Memory Model (JMM)'),
        p('Compiler, JIT và CPU được phép sắp xếp lại lệnh và lưu đệm để chạy nhanh. JMM định nghĩa khi nào một thay đổi của luồng này được luồng khác <strong>nhìn thấy</strong>, qua quan hệ <strong>happens-before</strong>:'),
        table(['Quan hệ happens-before', 'Ý nghĩa'], [
          ['Cùng một luồng', 'Lệnh trước happens-before lệnh sau (theo thứ tự chương trình)'],
          ['<code>synchronized</code>', 'Mở khoá monitor happens-before lần khoá kế tiếp của cùng monitor'],
          ['<code>volatile</code>', 'Ghi volatile happens-before các lần đọc sau đó của cùng biến'],
          ['<code>Thread.start()</code> / <code>join()</code>', 'Mọi thứ trước <code>start()</code> được luồng con thấy; mọi thứ luồng con làm được thấy sau <code>join()</code>'],
          ['Trường <code>final</code>', 'Object khởi tạo xong (constructor kết thúc) thì mọi luồng thấy đúng giá trị final, kể cả không đồng bộ'],
        ]),
        code(J`
class Config {                           // KHÔNG an toàn khi công bố qua luồng
    private Map<String, String> map;
    void init() { map = new HashMap<>(Map.of("mode", "fast")); }   // luồng khác có thể thấy map == null
}

class SafeConfig {                       // AN TOÀN: final + bất biến
    private final Map<String, String> map = Map.of("mode", "fast");
}
`),
        tip('Quy tắc thực hành: dùng cấu trúc bất biến (record, <code>List.of</code>, field <code>final</code>) và các lớp trong <code>java.util.concurrent</code>. Tránh tự suy luận về thứ tự lệnh khi không dùng đồng bộ.'),

        h('6. Rò rỉ bộ nhớ trong Java'),
        p('Java có GC nhưng vẫn rò rỉ được: object "còn tham chiếu" mà bạn không còn dùng. Bốn nguyên nhân hay gặp:'),
        code(J`
// 1) Collection static chỉ thêm, không bao giờ xoá
static final Map<String, Session> CACHE = new HashMap<>();      // phình mãi → cần giới hạn / TTL

// 2) Listener đăng ký mà không huỷ đăng ký
button.addListener(this::onClick);                               // giữ "this" sống mãi

// 3) ThreadLocal trong thread pool quên remove()
static final ThreadLocal<BigObject> CTX = new ThreadLocal<>();    // luồng sống lâu → object sống lâu

// 4) Tài nguyên không đóng (Connection, Stream) → luôn dùng try-with-resources
`),
        table(['Loại tham chiếu', 'Khi nào bị GC', 'Dùng cho'], [
          ['Strong (thường)', 'Không bao giờ khi còn với tới được', 'Mọi biến thông thường'],
          ['<code>SoftReference</code>', 'Khi sắp hết bộ nhớ', 'Cache nhạy bộ nhớ (hiếm; ưu tiên Caffeine)'],
          ['<code>WeakReference</code>', 'Ở lần GC kế tiếp nếu không còn strong ref', '<code>WeakHashMap</code>, gắn metadata không giữ object sống'],
          ['<code>PhantomReference</code>', 'Sau khi object đã bị dọn', 'Dọn tài nguyên native (thường qua <code>Cleaner</code>)'],
        ]),

        h('7. Công cụ chẩn đoán nhanh'),
        code(J`
jcmd                                  # liệt kê tiến trình Java
jcmd <pid> GC.heap_info               # tình trạng heap
jcmd <pid> GC.class_histogram | head  # đếm object theo class (class nào chiếm nhiều?)
jcmd <pid> GC.heap_dump heap.hprof    # dump heap để mở bằng Eclipse MAT / VisualVM
jcmd <pid> Thread.print               # thread dump (tìm deadlock)
jstat -gcutil <pid> 1000              # thống kê GC mỗi giây
`, { lang: 'bash' }),
        note('Giai đoạn 8 (bài 63) sẽ đào sâu JFR, heap dump và cách đọc kết quả. Ở bài này, mục tiêu là bạn biết các công cụ tồn tại và dùng được lệnh cơ bản.'),
      ],
      summary: [
        'Stack giữ frame/biến cục bộ; heap giữ object; metaspace giữ metadata class.',
        'G1 là mặc định; ZGC/Shenandoah khi cần độ trễ rất thấp; Parallel cho batch.',
        'Dùng <code>-Xlog:gc</code>, <code>jcmd</code>, <code>jstat</code> để quan sát; heap tăng sau mỗi GC là dấu hiệu rò rỉ.',
        'JMM: chia sẻ dữ liệu an toàn qua <code>volatile</code>, <code>synchronized</code>, <code>final</code>, bất biến.',
        'Java 25: compact object headers (<code>-XX:+UseCompactObjectHeaders</code>) giảm kích thước object.',
      ],
      exercises: [
        { title: 'Đọc log GC', desc: 'Viết chương trình cấp phát liên tục nhiều object nhỏ trong vòng lặp. Chạy với <code>-Xmx256m -Xlog:gc</code> và giải thích các dòng log: loại GC, heap trước/sau, thời gian.', hint: 'Ví dụ: tạo <code>new byte[1024]</code> hàng triệu lần nhưng không giữ lại.' },
        { title: 'Tạo và tìm một memory leak', desc: 'Viết ứng dụng nhỏ có static <code>Map</code> chỉ thêm. Chạy với <code>-Xmx128m</code> đến khi OOM, dùng <code>jcmd GC.class_histogram</code> để tìm class chiếm nhiều nhất, rồi sửa bằng cache có giới hạn (LRU ở bài 13).', hint: 'Bật <code>-XX:+HeapDumpOnOutOfMemoryError</code> để có file dump phân tích sau.' },
        { title: 'So sánh bộ thu gom', desc: 'Chạy cùng một chương trình tạo nhiều object với G1, ZGC và Parallel. So sánh tổng thời gian chạy và độ dài tạm dừng lớn nhất trong log GC.', hint: '<code>-XX:+UseG1GC</code>, <code>-XX:+UseZGC</code>, <code>-XX:+UseParallelGC</code>.' },
        { title: 'Đo compact object headers', desc: 'Tạo 5 triệu object nhỏ (<code>record Point(int x, int y)</code>) vào một <code>List</code>. Đo bộ nhớ heap đã dùng (<code>Runtime.totalMemory() - freeMemory()</code>) với và không có <code>-XX:+UseCompactObjectHeaders</code>.', hint: 'Gọi <code>System.gc()</code> trước khi đo để kết quả ổn định hơn (chỉ dùng trong thí nghiệm).' },
      ],
      quiz: [
        { q: 'Object được cấp phát ở đâu?', options: ['Stack', 'Heap', 'Metaspace', 'Code cache'], answer: 1, explain: 'Object và mảng nằm ở heap; biến cục bộ (và tham chiếu tới object) nằm trên stack.' },
        { q: 'Dấu hiệu điển hình của rò rỉ bộ nhớ trong log GC?', options: ['Thời gian tạm dừng bằng 0', 'Dung lượng heap sau mỗi lần GC cứ tăng dần', 'Có quá nhiều GC trẻ', 'Có dòng "Pause Young"'], answer: 1, explain: 'Nếu bộ nhớ sau GC không giảm về mức nền mà liên tục tăng, có object không còn dùng nhưng vẫn bị tham chiếu.' },
        { q: 'Vì sao <code>volatile</code> không đủ để làm <code>counter++</code> an toàn?', options: ['volatile chậm', 'volatile bảo đảm nhìn thấy nhưng không làm chuỗi đọc–cộng–ghi nguyên tử', 'volatile chỉ dùng cho object', 'Do thứ tự khai báo'], answer: 1, explain: 'Cần <code>AtomicInteger</code>, <code>synchronized</code> hoặc Lock cho thao tác tổng hợp.' },
        { q: 'Compact object headers ở Java 25?', options: ['Bật sẵn, không thể tắt', 'Tính năng chính thức, tắt mặc định, bật bằng cờ', 'Chỉ dành cho Windows', 'Làm object lớn hơn'], answer: 1, explain: 'Header thu gọn còn 8 byte, giúp object nhỏ hơn; cần bật bằng <code>-XX:+UseCompactObjectHeaders</code>.' },
      ],
    },

    /* ───────────────────────── BÀI 22 ───────────────────────── */
    22: {
      time: '100 phút', level: 'Nâng cao',
      goals: [
        'Dùng Reflection API để đọc cấu trúc class, gọi method, đọc/ghi field',
        'Tự định nghĩa annotation và đọc chúng lúc chạy',
        'Tạo dynamic proxy và hiểu cách Spring AOP/@Transactional hoạt động',
        'Hiểu cơ chế nạp class (classloader, delegation, khởi tạo)',
        'Nhận ra các rủi ro của reflection và liên hệ với Spring',
      ],
      blocks: [
        h('1. Reflection là gì?'),
        p('Reflection cho phép chương trình <strong>tự quan sát và thao tác chính nó lúc chạy</strong>: biết một class có field/method gì, tạo object theo tên, gọi method không biết trước lúc biên dịch. Đây là nền tảng của framework: Spring (DI), Jackson (JSON), Hibernate (ORM), JUnit.'),
        code(J`
Class<?> c = Class.forName("com.example.User");   // hoặc User.class, hoặc obj.getClass()

c.getSimpleName();                                // "User"
for (var f : c.getDeclaredFields()) System.out.println(f.getType().getSimpleName() + " " + f.getName());
for (var m : c.getDeclaredMethods()) System.out.println(m.getName());

Object user = c.getDeclaredConstructor(String.class).newInstance("An");
Method getName = c.getMethod("name");
Object result = getName.invoke(user);             // gọi user.name()

Field secret = c.getDeclaredField("password");
secret.setAccessible(true);                       // vượt qua private (bị giới hạn bởi module, xem dưới)
secret.set(user, "123456");
`),
        p('Với <code>record</code>, bạn đọc được các thành phần:'),
        code(J`
record Point(int x, int y) { }

for (RecordComponent rc : Point.class.getRecordComponents()) {
    System.out.println(rc.getName() + " : " + rc.getType());
}
`, { out: 'x : int\ny : int' }),
        warn('Reflection <strong>chậm hơn</strong> gọi trực tiếp, mất kiểm tra kiểu lúc biên dịch (lỗi chỉ lộ ra lúc chạy), và phá vỡ đóng gói. Từ Java 17 các package nội bộ của JDK bị đóng mạnh: truy cập bằng <code>setAccessible</code> sẽ ném <code>InaccessibleObjectException</code> trừ khi module <code>opens</code> package đó (hoặc dùng <code>--add-opens</code>).'),

        h('2. Annotation'),
        p('Annotation là siêu dữ liệu gắn lên class, field, method, tham số. Bản thân annotation <strong>không làm gì</strong>; một đoạn code khác (compiler, framework) đọc rồi hành động.'),
        code(J`
@Retention(RetentionPolicy.RUNTIME)        // còn lại lúc chạy (mặc định chỉ tồn tại ở class file)
@Target(ElementType.FIELD)                 // chỉ gắn lên field
public @interface NotBlank {
    String message() default "không được để trống";
}

@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.FIELD)
public @interface Range {
    int min();
    int max();
}
`),
        p('Xây một bộ kiểm tra hợp lệ nhỏ, đúng ý tưởng của <code>jakarta.validation</code> mà bạn sẽ dùng ở Spring:'),
        code(J`
class SignUp {
    @NotBlank String username;
    @Range(min = 18, max = 120) int age;
    SignUp(String username, int age) { this.username = username; this.age = age; }
}

static List<String> validate(Object obj) throws IllegalAccessException {
    var errors = new ArrayList<String>();
    for (Field f : obj.getClass().getDeclaredFields()) {
        f.setAccessible(true);
        Object value = f.get(obj);

        NotBlank nb = f.getAnnotation(NotBlank.class);
        if (nb != null && (value == null || value.toString().isBlank())) {
            errors.add(f.getName() + " " + nb.message());
        }
        Range r = f.getAnnotation(Range.class);
        if (r != null && ((int) value < r.min() || (int) value > r.max())) {
            errors.add(f.getName() + " phải trong [" + r.min() + ", " + r.max() + "]");
        }
    }
    return errors;
}

validate(new SignUp(" ", 10));   // [username không được để trống, age phải trong [18, 120]]
`),
        table(['Meta-annotation', 'Ý nghĩa'], [
          ['<code>@Retention</code>', 'SOURCE (chỉ trong mã nguồn), CLASS (có trong .class), RUNTIME (đọc được bằng reflection)'],
          ['<code>@Target</code>', 'Nơi được phép gắn: TYPE, FIELD, METHOD, PARAMETER…'],
          ['<code>@Inherited</code>', 'Lớp con thừa hưởng annotation của lớp cha'],
          ['<code>@Repeatable</code>', 'Cho phép gắn nhiều lần cùng một annotation'],
        ]),

        h('3. Dynamic proxy'),
        p('<code>java.lang.reflect.Proxy</code> tạo <strong>lúc chạy</strong> một object cài đặt interface mà mọi lời gọi method đi qua một <code>InvocationHandler</code>. Đây là cách chèn thêm hành vi (log, đo thời gian, giao dịch, kiểm tra quyền) mà không sửa code gốc.'),
        code(J`
interface OrderService {
    String place(String item);
}

class RealOrderService implements OrderService {
    public String place(String item) { return "đã đặt " + item; }
}

@SuppressWarnings("unchecked")
static <T> T timed(T target, Class<T> iface) {
    return (T) Proxy.newProxyInstance(
        iface.getClassLoader(),
        new Class<?>[] { iface },
        (proxy, method, args) -> {
            long start = System.nanoTime();
            try {
                return method.invoke(target, args);                 // gọi object thật
            } finally {
                System.out.printf("%s mất %d µs%n", method.getName(), (System.nanoTime() - start) / 1000);
            }
        });
}

OrderService svc = timed(new RealOrderService(), OrderService.class);
svc.place("laptop");           // in thời gian rồi trả "đã đặt laptop"
`),
        note('Đây chính là cơ chế của Spring AOP: <code>@Transactional</code>, <code>@Cacheable</code>, <code>@Async</code>… đều hoạt động nhờ proxy bọc quanh bean của bạn. Với class không có interface, Spring tạo proxy bằng cách tạo lớp con (CGLIB/ByteBuddy).'),
        warn('<strong>Bẫy self-invocation của Spring:</strong> khi method trong cùng một bean gọi method khác của chính nó (<code>this.other()</code>), lời gọi không đi qua proxy, nên <code>@Transactional</code>/<code>@Cacheable</code> trên method kia <em>không có tác dụng</em>. Bài 41 sẽ quay lại chuyện này.'),

        h('4. Nạp class (class loading)'),
        p('JVM nạp class <strong>lười</strong>, lần đầu tiên cần đến. Mỗi class có ba bước chính: <em>loading</em> (đọc bytecode) → <em>linking</em> (kiểm tra, chuẩn bị, phân giải) → <em>initialization</em> (chạy khối <code>static</code>).'),
        code(J`
Bootstrap ClassLoader      (nạp java.base: String, List, …)
        ▲
Platform ClassLoader       (các module nền tảng như java.sql)
        ▲
Application ClassLoader    (class của bạn trên classpath)
        ▲
Classloader tuỳ biến       (Tomcat webapp, plugin, hot reload của Spring DevTools)
`, { lang: 'text' }),
        ul([
          '<strong>Ủy quyền cho cha trước</strong> (parent delegation): classloader hỏi cha trước khi tự nạp. Nhờ vậy bạn không thể "thay" <code>java.lang.String</code> bằng bản của mình.',
          'Cùng tên class nhưng khác classloader là <strong>hai class khác nhau</strong> (nguồn gốc của lỗi <code>ClassCastException</code> kỳ lạ trong ứng dụng có plugin).',
          'Khối <code>static { … }</code> chạy một lần khi class được khởi tạo lần đầu, theo thứ tự từ trên xuống.',
        ]),
        code(J`
class Holder {
    static { System.out.println("Holder được khởi tạo"); }
    static final int CONSTANT = 42;          // hằng thời gian biên dịch: dùng nó KHÔNG kích hoạt khởi tạo
    static int counter = 0;
}

int a = Holder.CONSTANT;     // không in gì
int b = Holder.counter;      // in "Holder được khởi tạo"
`),

        h('5. Liên hệ với Spring'),
        table(['Tính năng Spring', 'Dựa trên'], [
          ['Component scan (<code>@Component</code>, <code>@Service</code>)', 'Quét classpath, đọc annotation lúc chạy'],
          ['Dependency Injection (<code>@Autowired</code>, constructor)', 'Reflection: tìm constructor/field, tạo bean, gán phụ thuộc'],
          ['<code>@Transactional</code>, <code>@Cacheable</code>, <code>@Async</code>', 'Dynamic proxy / sinh lớp con'],
          ['Jackson (JSON ⇄ object)', 'Reflection trên field/getter/record component (cần <code>opens</code> nếu dùng module)'],
          ['Hibernate/JPA', 'Reflection + proxy cho lazy loading'],
        ]),
        tip('Reflection khó chịu với <strong>GraalVM Native Image</strong> vì chương trình được phân tích trước khi chạy (AOT). Spring có "AOT processing" để sinh sẵn các gợi ý này; ở bài 68 bạn sẽ thấy lý do.'),
      ],
      summary: [
        'Reflection: quan sát và thao tác class lúc chạy; mạnh nhưng chậm và mất an toàn kiểu.',
        'Annotation chỉ là siêu dữ liệu: cần code khác (framework) đọc và xử lý.',
        'Dynamic proxy là nền tảng của Spring AOP; nhớ bẫy self-invocation.',
        'Class loader nạp lười, uỷ quyền cho cha, khởi tạo static đúng một lần.',
      ],
      exercises: [
        { title: 'Mini validator', desc: 'Hoàn thiện bộ kiểm tra: thêm <code>@Email</code> (chứa <code>@</code>) và <code>@Size(min,max)</code> cho String. Hỗ trợ cả field của <code>record</code> bằng <code>getRecordComponents()</code>.', hint: 'Với record, annotation gắn trên component có thể lan tới field/accessor tuỳ <code>@Target</code>; thử cho <code>@Target({FIELD, RECORD_COMPONENT})</code>.' },
        { title: 'Proxy ghi log và retry', desc: 'Viết <code>Proxy</code> tự động ghi log tham số/kết quả của mọi method và thử lại tối đa 3 lần nếu ném <code>IllegalStateException</code>.', hint: 'Method ném exception qua <code>invoke</code> bị bọc trong <code>InvocationTargetException</code>; lấy <code>getCause()</code>.' },
        { title: 'Annotation @Timed', desc: 'Định nghĩa <code>@Timed</code> (RUNTIME, METHOD). Proxy chỉ đo thời gian các method có gắn annotation này.', hint: 'Trong handler: <code>target.getClass().getMethod(method.getName(), method.getParameterTypes()).isAnnotationPresent(Timed.class)</code>.' },
        { title: 'Mini DI container', desc: 'Viết <code>Container</code> có <code>register(Class)</code> và <code>get(Class)</code>: tạo bean bằng constructor duy nhất, tự tạo các tham số constructor đệ quy. Phát hiện vòng phụ thuộc.', hint: '<code>getDeclaredConstructors()[0]</code>, cache singleton vào <code>Map&lt;Class, Object&gt;</code>, dùng tập "đang tạo" để phát hiện vòng.' },
      ],
      quiz: [
        { q: 'Vì sao annotation cần <code>@Retention(RUNTIME)</code> để đọc bằng reflection?', options: ['Để chạy nhanh hơn', 'Mặc định annotation không được giữ lại lúc chạy', 'Bắt buộc cho mọi annotation', 'Để dùng được với record'], answer: 1, explain: 'Chính sách mặc định là CLASS: có trong file .class nhưng không đọc được lúc chạy. Cần RUNTIME.' },
        { q: 'Vì sao <code>@Transactional</code> không có tác dụng khi gọi <code>this.save()</code> trong cùng bean?', options: ['Spring bị lỗi', 'Lời gọi nội bộ không đi qua proxy', 'Annotation chỉ dùng cho controller', 'Vì save là public'], answer: 1, explain: 'Proxy chỉ chặn lời gọi từ bên ngoài. Gọi <code>this.method()</code> bỏ qua proxy nên hành vi bổ sung không chạy.' },
        { q: 'Theo cơ chế uỷ quyền cha (parent delegation), điều gì đúng?', options: ['Bạn có thể thay <code>java.lang.String</code> bằng bản tự viết', 'Classloader hỏi cha trước khi tự nạp class', 'Mỗi class chỉ được nạp bởi Application loader', 'Classpath được quét lúc biên dịch'], answer: 1, explain: 'Nhờ vậy class cốt lõi của JDK luôn do Bootstrap loader nạp, không bị ghi đè.' },
      ],
    },

    /* ───────────────────────── BÀI 23 ───────────────────────── */
    23: {
      time: '120 phút', level: 'Nâng cao',
      goals: [
        'Viết code sạch: đặt tên, hàm nhỏ, tránh số ma thuật, comment đúng chỗ',
        'Nhận diện code smell phổ biến và cách tái cấu trúc',
        'Hiểu và áp dụng năm nguyên tắc SOLID bằng ví dụ Java',
        'Dùng các design pattern thông dụng (Strategy, Factory, Builder, Observer, Decorator, Template Method, Adapter) đúng lúc',
        'Thiết kế code dễ test, dễ thay đổi',
      ],
      blocks: [
        h('1. Code sạch: những quy tắc thực dụng'),
        ul([
          '<strong>Tên nói lên ý định.</strong> <code>int d;</code> kém; <code>int daysSinceLastLogin;</code> tốt. Method là động từ, class là danh từ, boolean đọc như câu hỏi (<code>isExpired</code>).',
          '<strong>Hàm nhỏ, làm một việc.</strong> Nếu phải viết "và" khi mô tả method, hãy tách.',
          '<strong>Ít tham số</strong> (≤ 3). Nhiều hơn thì gom vào <code>record</code>.',
          '<strong>Không dùng cờ boolean làm tham số</strong> (<code>render(true)</code> không ai hiểu); tách hai method hoặc dùng enum.',
          '<strong>Không có số ma thuật:</strong> đặt tên cho hằng số.',
          '<strong>Return sớm</strong> để tránh lồng <code>if</code> sâu.',
          '<strong>Comment giải thích <em>vì sao</em></strong>, không lặp lại <em>cái gì</em>: code đã nói điều đó.',
          '<strong>Ưu tiên bất biến</strong> (record, <code>final</code>), tránh trạng thái dùng chung.',
        ]),
        p('Ví dụ tái cấu trúc:'),
        code(J`
// Trước
public double calc(Order o, boolean f) {
    double t = 0;
    for (Item i : o.items) {
        t += i.p * i.q;
    }
    if (f) {
        if (t > 1000000) {
            t = t * 0.9;
        }
    }
    return t;
}
`, { title: 'Khó đọc' }),
        code(J`
// Sau
private static final double LOYALTY_DISCOUNT = 0.10;
private static final long   DISCOUNT_THRESHOLD = 1_000_000;

public double totalFor(Order order, Customer customer) {
    double subtotal = order.items().stream()
        .mapToDouble(item -> item.price() * item.quantity())
        .sum();

    if (!customer.isLoyal() || subtotal <= DISCOUNT_THRESHOLD) {
        return subtotal;
    }
    return subtotal * (1 - LOYALTY_DISCOUNT);
}
`, { title: 'Dễ đọc' }),

        h('2. Code smell thường gặp'),
        table(['Mùi', 'Dấu hiệu', 'Hướng xử lý'], [
          ['Method quá dài', 'Cuộn nhiều màn hình, nhiều cấp thụt lề', 'Tách method (<em>extract method</em>), đặt tên rõ'],
          ['God class', 'Một class làm đủ việc, hàng nghìn dòng', 'Tách theo trách nhiệm (SRP)'],
          ['Trùng lặp code', 'Copy-paste cùng đoạn ở nhiều nơi', 'Rút thành method/class chung'],
          ['Chuỗi if/switch lặp theo "loại"', 'Cùng một switch xuất hiện nhiều nơi', 'Đa hình, Strategy, sealed + switch'],
          ['Primitive obsession', 'Dùng <code>String</code>/<code>long</code> cho email, tiền, id', 'Tạo kiểu riêng bằng <code>record</code> (<code>Email</code>, <code>Money</code>)'],
          ['Tham số dài', 'Method có 6+ tham số', 'Gom vào record / Builder'],
          ['Feature envy', 'Method toàn gọi getter của class khác', 'Chuyển method sang class sở hữu dữ liệu'],
        ]),

        h('3. SOLID'),
        h3('S — Single Responsibility: một lý do để thay đổi'),
        code(J`
// Sai: ba trách nhiệm trong một class
class OrderService {
    void place(Order o) { /* nghiệp vụ */ saveToDb(o); sendEmail(o); }
    void saveToDb(Order o) { … }
    void sendEmail(Order o) { … }
}

// Đúng: mỗi class một việc, ghép lại qua constructor
class OrderService {
    private final OrderRepository repo;
    private final Notifier notifier;
    OrderService(OrderRepository repo, Notifier notifier) { this.repo = repo; this.notifier = notifier; }
    void place(Order o) { repo.save(o); notifier.orderPlaced(o); }
}
`),
        h3('O — Open/Closed: mở để mở rộng, đóng với sửa đổi'),
        code(J`
// Sai: thêm loại giảm giá phải sửa method này
double discount(String type, double amount) {
    if (type.equals("VIP")) return amount * 0.8;
    if (type.equals("STAFF")) return amount * 0.7;
    return amount;
}

// Đúng: thêm loại mới = thêm class/lambda mới, không sửa code cũ
interface DiscountPolicy { double apply(double amount); }

Map<String, DiscountPolicy> policies = Map.of(
    "VIP",   amount -> amount * 0.8,
    "STAFF", amount -> amount * 0.7);
`),
        h3('L — Liskov Substitution: kiểu con thay được kiểu cha'),
        p('Lớp con không được phá vỡ hợp đồng của lớp cha. Ví dụ kinh điển: <code>Square extends Rectangle</code> sai vì <code>setWidth</code> làm đổi cả chiều cao, code dùng <code>Rectangle</code> bị "bất ngờ". Nếu lớp con phải ném <code>UnsupportedOperationException</code> cho method của cha, thiết kế kế thừa đó có vấn đề; hãy dùng composition hoặc interface nhỏ hơn.'),
        h3('I — Interface Segregation: interface nhỏ, tập trung'),
        code(J`
// Sai: ép máy in đơn giản phải cài đặt fax, scan
interface Machine { void print(Doc d); void scan(Doc d); void fax(Doc d); }

// Đúng
interface Printer { void print(Doc d); }
interface Scanner { void scan(Doc d); }
class OfficeMachine implements Printer, Scanner { … }
class BasicPrinter implements Printer { … }
`),
        h3('D — Dependency Inversion: phụ thuộc vào trừu tượng'),
        code(J`
// Sai: nghiệp vụ gắn chặt vào cài đặt cụ thể
class ReportService {
    private final MySqlReportRepository repo = new MySqlReportRepository();
}

// Đúng: phụ thuộc interface, nhận qua constructor (dependency injection)
class ReportService {
    private final ReportRepository repo;
    ReportService(ReportRepository repo) { this.repo = repo; }
}
`),
        note('<strong>Spring chính là một bộ máy Dependency Inversion/Injection.</strong> Bạn khai báo interface và constructor; Spring chọn cài đặt cụ thể và tiêm vào. Dễ thay bằng bản giả (mock) khi test.'),

        h('4. Design pattern thường dùng'),
        h3('Strategy — đổi thuật toán lúc chạy'),
        code(J`
interface ShippingPolicy { long fee(Order order); }

ShippingPolicy standard = o -> 30_000;
ShippingPolicy free     = o -> 0;
ShippingPolicy byWeight = o -> 10_000 + o.weightKg() * 5_000L;

long fee = (o.total() > 500_000 ? free : byWeight).fee(o);
`),
        h3('Factory / static factory — che giấu việc tạo object'),
        code(J`
sealed interface Notifier permits EmailNotifier, SmsNotifier { }

static Notifier forChannel(String channel) {
    return switch (channel) {
        case "email" -> new EmailNotifier();
        case "sms"   -> new SmsNotifier();
        default -> throw new IllegalArgumentException("Kênh không hỗ trợ: " + channel);
    };
}
`),
        h3('Decorator — thêm hành vi bằng cách bọc'),
        code(J`
interface ProductRepository { Optional<Product> findById(long id); }

class CachingProductRepository implements ProductRepository {
    private final ProductRepository delegate;
    private final Map<Long, Product> cache = new ConcurrentHashMap<>();

    CachingProductRepository(ProductRepository delegate) { this.delegate = delegate; }

    public Optional<Product> findById(long id) {
        var hit = cache.get(id);
        if (hit != null) return Optional.of(hit);
        var found = delegate.findById(id);
        found.ifPresent(p -> cache.put(id, p));
        return found;
    }
}

ProductRepository repo = new CachingProductRepository(new JdbcProductRepository());
`),
        h3('Observer — phát và lắng nghe sự kiện'),
        code(J`
class EventBus {
    private final List<Consumer<OrderPlaced>> listeners = new CopyOnWriteArrayList<>();
    void subscribe(Consumer<OrderPlaced> l) { listeners.add(l); }
    void publish(OrderPlaced e) { listeners.forEach(l -> l.accept(e)); }
}
// Spring có sẵn: ApplicationEventPublisher và @EventListener
`),
        table(['Pattern', 'Khi nào dùng', 'Bạn đã/sẽ gặp'], [
          ['Strategy', 'Nhiều cách làm cùng một việc', '<code>Comparator</code>, <code>PasswordEncoder</code> của Spring Security'],
          ['Factory', 'Tạo object theo điều kiện', '<code>List.of</code>, <code>Optional.of</code>, <code>BeanFactory</code>'],
          ['Builder', 'Object có nhiều tham số tuỳ chọn', '<code>HttpRequest.newBuilder()</code>, <code>StringBuilder</code>'],
          ['Decorator', 'Thêm tính năng mà không sửa class gốc', '<code>BufferedReader</code>, caching/logging repository'],
          ['Observer', 'Một nơi thay đổi, nhiều nơi cần biết', '<code>@EventListener</code>, Kafka consumer'],
          ['Template Method', 'Khung thuật toán cố định, bước thay đổi được', '<code>JdbcTemplate</code>, <code>HttpServlet</code>'],
          ['Adapter', 'Nối hai interface không tương thích', 'Bọc thư viện bên thứ ba sau interface của bạn'],
          ['Proxy', 'Kiểm soát truy cập, thêm hành vi', 'Spring AOP (bài 22)'],
          ['Singleton', 'Một thể hiện duy nhất', 'Nên để Spring quản lý bean singleton, <strong>đừng</strong> tự viết static getInstance'],
        ]),
        warn('Pattern là công cụ để giải một bài toán cụ thể, không phải mục tiêu. Đừng nhồi pattern vào code đơn giản. Quy tắc <strong>YAGNI</strong> ("bạn sẽ không cần nó") và <strong>KISS</strong> (giữ đơn giản) luôn đi trước. Hãy tái cấu trúc sang pattern khi sự đau đớn đã rõ ràng, ví dụ khi đã có điều kiện <code>if</code> lặp ở ba nơi.'),

        h('5. Thiết kế để dễ test'),
        ul([
          '<strong>Nhận phụ thuộc qua constructor</strong>, không <code>new</code> bên trong nghiệp vụ.',
          '<strong>Thời gian và ngẫu nhiên là phụ thuộc:</strong> nhận <code>Clock</code>, <code>RandomGenerator</code> thay vì gọi <code>now()</code>/<code>Math.random()</code>.',
          '<strong>Ưu tiên hàm thuần</strong> (cùng đầu vào, cùng đầu ra, không tác dụng phụ): dễ test nhất.',
          '<strong>Cô lập I/O ở biên</strong>: nghiệp vụ không trực tiếp đọc file/mạng.',
        ]),
        code(J`
class SubscriptionService {
    private final Clock clock;
    SubscriptionService(Clock clock) { this.clock = clock; }

    boolean isExpired(Subscription s) {
        return s.expiresAt().isBefore(Instant.now(clock));
    }
}

// Test không phụ thuộc giờ thật
var fixed = Clock.fixed(Instant.parse("2026-12-04T00:00:00Z"), ZoneOffset.UTC);
var service = new SubscriptionService(fixed);
`),
      ],
      summary: [
        'Tên rõ ràng, hàm nhỏ, không số ma thuật, return sớm, bất biến.',
        'SOLID: SRP, OCP, LSP, ISP, DIP. Spring hiện thực hoá DIP bằng dependency injection.',
        'Strategy, Factory, Builder, Decorator, Observer… chỉ dùng khi bài toán thật sự cần.',
        'Thiết kế cho test: tiêm phụ thuộc (kể cả <code>Clock</code>), hàm thuần, cô lập I/O.',
      ],
      exercises: [
        { title: 'Tái cấu trúc đoạn code lộn xộn', desc: 'Cho method <code>process(Order o)</code> 80 dòng vừa kiểm tra, tính tiền, lưu DB, gửi mail. Tách thành các class theo SRP và đưa phụ thuộc vào constructor.', hint: 'Bắt đầu bằng Extract Method; sau đó gom các method liên quan thành class (<code>PriceCalculator</code>, <code>OrderRepository</code>, <code>Notifier</code>).' },
        { title: 'Chính sách giảm giá bằng Strategy', desc: 'Cài đặt các chính sách giảm giá: theo phần trăm, theo số tiền cố định, mua 3 tặng 1, và kết hợp nhiều chính sách (chọn có lợi nhất). Không dùng chuỗi <code>if</code> theo loại.', hint: 'Interface <code>DiscountPolicy</code>; chính sách kết hợp là một class chứa <code>List&lt;DiscountPolicy&gt;</code> và dùng <code>stream().max(...)</code>.' },
        { title: 'Decorator cho repository', desc: 'Với <code>UserRepository</code>, viết hai decorator: <code>LoggingUserRepository</code> (log mọi lời gọi) và <code>CachingUserRepository</code>. Ghép chúng theo nhiều thứ tự và giải thích khác biệt.', hint: 'Log bên ngoài cache sẽ log cả lượt trúng cache; log bên trong chỉ log lượt thật sự chạm DB.' },
        { title: 'Bắt lỗi vi phạm LSP', desc: 'Cho <code>class ReadOnlyList extends ArrayList</code> ném <code>UnsupportedOperationException</code> ở <code>add</code>. Viết đoạn code client dùng <code>List</code> bị hỏng, rồi đề xuất thiết kế thay thế đúng.', hint: 'Dùng <code>List.copyOf</code> / interface chỉ đọc riêng thay vì kế thừa.' },
      ],
      quiz: [
        { q: 'Nguyên tắc nào nói "một class chỉ nên có một lý do để thay đổi"?', options: ['Open/Closed', 'Single Responsibility', 'Liskov Substitution', 'Interface Segregation'], answer: 1, explain: 'SRP: tách các trách nhiệm khác nhau (nghiệp vụ, lưu trữ, gửi thông báo) ra khỏi nhau.' },
        { q: 'Vì sao nhận <code>Clock</code> qua constructor tốt hơn gọi <code>Instant.now()</code> trong method?', options: ['Clock chạy nhanh hơn', 'Có thể thay bằng đồng hồ cố định khi test', 'Instant.now() bị cấm', 'Để dùng được record'], answer: 1, explain: 'Thời gian là một phụ thuộc ẩn; tiêm nó vào giúp test lặp lại được và không phụ thuộc giờ thật.' },
        { q: 'Dấu hiệu nào cho thấy nên dùng Strategy/đa hình?', options: ['Method có đúng 3 dòng', 'Cùng một chuỗi if/switch theo "loại" lặp lại ở nhiều nơi', 'Có field private', 'Dùng record'], answer: 1, explain: 'Mỗi khi thêm loại mới bạn phải sửa nhiều chỗ: dấu hiệu nên chuyển hành vi vào từng kiểu/chính sách.' },
        { q: 'Bạn nên làm gì với Singleton trong ứng dụng Spring?', options: ['Tự viết <code>static getInstance()</code>', 'Để Spring quản lý bean singleton và tiêm vào', 'Dùng biến toàn cục static', 'Không dùng DI'], answer: 1, explain: 'Bean mặc định của Spring là singleton, được quản lý và dễ thay thế khi test.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 2 ─────────────────────── */
    p2: {
      time: '8–12 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Áp dụng đa luồng, virtual thread, CompletableFuture/structured concurrency vào bài toán I/O thực tế',
        'Quan sát và đo hiệu năng: so sánh các mô hình thực thi, đọc log GC',
        'Dùng annotation, dynamic proxy và các nguyên tắc SOLID trong một thiết kế gọn',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Xây dựng <strong>Link Checker song song</strong>: đọc danh sách URL (từ file hoặc quét một trang HTML), kiểm tra đồng thời từng link còn sống không, đo thời gian phản hồi và xuất báo cáo. Sau đó <strong>đo và so sánh</strong> các cách thực thi.'),
        h3('Mô hình dữ liệu gợi ý'),
        code(J`
sealed interface CheckResult permits Ok, Broken, Failed {
    String url();
}
record Ok(String url, int status, Duration took) implements CheckResult { }
record Broken(String url, int status, Duration took) implements CheckResult { }     // 4xx, 5xx
record Failed(String url, String reason) implements CheckResult { }                  // timeout, DNS, TLS…

interface LinkChecker {
    CheckResult check(String url);
}
`),
        h3('Gọi HTTP bằng HttpClient của JDK'),
        code(J`
HttpClient client = HttpClient.newBuilder()
    .connectTimeout(Duration.ofSeconds(3))
    .followRedirects(HttpClient.Redirect.NORMAL)
    .build();

HttpRequest req = HttpRequest.newBuilder(URI.create(url))
    .method("HEAD", HttpRequest.BodyPublishers.noBody())       // chỉ cần status, không tải nội dung
    .timeout(Duration.ofSeconds(5))
    .build();

HttpResponse<Void> res = client.send(req, HttpResponse.BodyHandlers.discarding());
int status = res.statusCode();
`),
        h3('Chức năng bắt buộc'),
        ol([
          'Đọc danh sách URL từ file (bỏ dòng trống, loại trùng, bỏ qua dòng bắt đầu bằng <code>#</code>).',
          'Kiểm tra song song bằng <strong>ba chế độ</strong>, chọn qua tham số dòng lệnh: <code>sequential</code>, <code>pool</code> (<code>newFixedThreadPool(N)</code>) và <code>virtual</code> (virtual thread).',
          'Giới hạn đồng thời tối đa <code>--max-concurrent</code> (mặc định 50) bằng <code>Semaphore</code>, và giới hạn tối đa 3 yêu cầu đồng thời tới cùng một host.',
          'Mỗi link có timeout; lỗi mạng không làm sập chương trình mà trả về <code>Failed</code>. Thử lại tối đa 2 lần với chờ tăng dần (backoff) cho lỗi tạm thời.',
          'Báo cáo cuối: số link OK/hỏng/lỗi, 10 link chậm nhất, thời gian phản hồi trung vị và p95, nhóm theo host (stream + Collectors).',
          'Xuất báo cáo ra file Markdown.',
        ]),
        h3('Phần nâng cao về thiết kế và công cụ'),
        ul([
          'Tự định nghĩa annotation <code>@Timed</code> và một <strong>dynamic proxy</strong> bọc <code>LinkChecker</code> để ghi log thời gian từng lời gọi mà không sửa code kiểm tra.',
          'Dùng decorator hoặc proxy thứ hai để <strong>cache kết quả</strong> theo URL trong một lần chạy.',
          'Dùng <code>ScopedValue</code> truyền <code>runId</code> xuống mọi tác vụ để log có cùng mã chạy.',
          'Tuỳ chọn: viết bản dùng <code>StructuredTaskScope</code> (nhớ <code>--enable-preview</code>).',
        ]),

        h('2. Thí nghiệm đo lường (phần quan trọng nhất)'),
        p('Dùng 300–1000 URL (có thể dựng server giả bằng <code>python -m http.server</code> hoặc một endpoint cố tình chậm). Ghi lại bảng kết quả và viết 5–10 dòng nhận xét:'),
        table(['Chế độ', 'Tổng thời gian', 'Số luồng OS tối đa', 'Heap cao nhất', 'Nhận xét'], [
          ['sequential', '…', '…', '…', '…'],
          ['pool, N = 20', '…', '…', '…', '…'],
          ['pool, N = 200', '…', '…', '…', '…'],
          ['virtual', '…', '…', '…', '…'],
        ]),
        ul([
          'Chạy với <code>-Xlog:gc*</code> và <code>-Xmx256m</code>; xem GC có hoạt động nhiều không.',
          'Dùng <code>jcmd &lt;pid&gt; Thread.print</code> để xem số luồng; giải thích vì sao virtual thread không làm tăng số luồng OS.',
          'Thử đổi <code>--max-concurrent</code> từ 10 lên 500: điểm nào thì tốc độ ngừng tăng và vì sao (băng thông, server đích, giới hạn host)?',
        ]),

        h('3. Kiến trúc đề xuất'),
        code(J`
linkchecker/
└── src/main/java/com/example/linkchecker/
    ├── Main.java                    đọc tham số, nối các thành phần
    ├── model/                       CheckResult (sealed) và các record
    ├── check/                       LinkChecker (interface), HttpLinkChecker
    ├── exec/                        Runner: Sequential, FixedPool, VirtualThreads (cùng một interface)
    ├── support/                     TimedProxy, @Timed, CachingLinkChecker
    └── report/                      ReportService, MarkdownWriter
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Mô hình + <code>HttpLinkChecker</code> kiểm tra một URL; chạy tuần tự', '1,5 giờ'],
          ['2', 'Ba chế độ chạy qua interface <code>Runner</code>; Semaphore giới hạn đồng thời', '2 giờ'],
          ['3', 'Timeout, retry, giới hạn theo host; báo cáo bằng stream', '2 giờ'],
          ['4', '<code>@Timed</code> + proxy, cache decorator, ScopedValue', '2 giờ'],
          ['5', 'Thí nghiệm đo lường, viết nhận xét, README', '1–2 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Không có race condition: kết quả không đổi khi chạy 20 lần với dữ liệu giống nhau (kể cả thứ tự báo cáo nếu bạn sắp xếp).',
          'Không rò luồng: chương trình thoát sạch; mọi executor được đóng (try-with-resources).',
          'Mọi <code>InterruptedException</code> được xử lý đúng cách.',
          'Có bảng đo lường thật và nhận xét có số liệu, không chỉ cảm tính.',
          'Có thể thêm chế độ chạy thứ tư mà không sửa code của ba chế độ hiện có (OCP).',
          'Code kiểm tra được mà không cần mạng thật nhờ interface <code>LinkChecker</code> (viết một bản giả cho test).',
        ]),
        h3('Mở rộng'),
        ul([
          'Chế độ "crawl": tải một trang HTML, trích các <code>href</code> và kiểm tra, đệ quy tới độ sâu 2 (cẩn thận vòng lặp và chạm host).',
          'Xuất thêm JSON và HTML (text block).',
          'Dùng <code>Gatherers.mapConcurrent</code> để cài đặt một phiên bản rất ngắn.',
        ]),
      ],
      summary: [
        'Dự án này kết nối đa luồng, I/O, đo lường và thiết kế: đúng thứ bạn sẽ gặp với Spring Boot ở giai đoạn 7 và 8.',
        'Số liệu đo thật quan trọng hơn lý thuyết: hãy ghi lại kết quả.',
        'Khi xong, bạn đã sẵn sàng cho giai đoạn 3 (công cụ nền tảng) rồi giai đoạn 4 (Spring Boot).',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
