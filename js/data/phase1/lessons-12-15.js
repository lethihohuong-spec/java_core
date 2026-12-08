(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 12 ───────────────────────── */
    12: {
      time: '60 phút', level: 'Trung cấp',
      goals: [
        'Hiểu vì sao cần generics và viết được class/method/interface generic',
        'Dùng bounded type (extends) để ràng buộc kiểu',
        'Áp dụng wildcard theo nguyên tắc PECS',
        'Biết giới hạn do type erasure',
      ],
      blocks: [
        h('1. Vì sao cần generics?'),
        p('Trước generics, collection chứa <code>Object</code> và bạn phải ép kiểu, dễ lỗi lúc chạy. Generics đưa việc kiểm tra kiểu về <strong>lúc biên dịch</strong>.'),
        code(J`
List raw = new ArrayList();           // kiểu thô: tránh dùng
raw.add("abc");
raw.add(42);
String s = (String) raw.get(1);       // ClassCastException khi chạy!

List<String> names = new ArrayList<>();
names.add("abc");
// names.add(42);                     // lỗi biên dịch: bắt lỗi ngay từ sớm
String first = names.get(0);          // không cần ép kiểu
`),

        h('2. Class, record và interface generic'),
        code(J`
public class Box<T> {
    private T value;
    public Box(T value) { this.value = value; }
    public T get() { return value; }
    public void set(T value) { this.value = value; }
}

Box<String> b = new Box<>("hi");        // <> (diamond): để trình biên dịch tự suy luận

public record Pair<A, B>(A first, B second) {
    public Pair<B, A> swap() { return new Pair<>(second, first); }
}

// Mẫu bạn sẽ gặp trong Spring Data
public interface Repository<T, ID> {
    Optional<T> findById(ID id);
    T save(T entity);
}
`),

        h('3. Method generic và ràng buộc kiểu'),
        code(J`
public static <T extends Comparable<T>> T max(List<T> list) {
    T best = list.get(0);
    for (T t : list) {
        if (t.compareTo(best) > 0) best = t;
    }
    return best;
}

max(List.of(3, 9, 4));                  // 9
max(List.of("an", "binh", "chi"));      // "chi"
// max(List.of(new Object()))           // lỗi: Object không Comparable
`),

        h('4. Wildcard và nguyên tắc PECS'),
        p('<code>List&lt;Integer&gt;</code> <strong>không phải</strong> là <code>List&lt;Number&gt;</code> (generics bất biến). Muốn nhận "list của một kiểu con nào đó", dùng wildcard.'),
        code(J`
// Producer Extends: chỉ ĐỌC từ list
static double sum(List<? extends Number> nums) {
    double total = 0;
    for (Number n : nums) total += n.doubleValue();
    return total;
}
sum(List.of(1, 2, 3));           // List<Integer> được chấp nhận
sum(List.of(1.5, 2.5));          // List<Double> cũng được

// Consumer Super: chỉ GHI vào list
static void fill(List<? super Integer> out) {
    for (int i = 0; i < 3; i++) out.add(i);
}
fill(new ArrayList<Number>());   // List<Number> chứa được Integer
fill(new ArrayList<Object>());
`),
        table(['Wildcard', 'Đọc', 'Ghi', 'Dùng khi'], [
          ['<code>? extends T</code>', 'Lấy ra được T', 'Gần như không (trừ null)', 'Producer: dữ liệu đi ra khỏi cấu trúc'],
          ['<code>? super T</code>', 'Chỉ ra Object', 'Thêm được T', 'Consumer: dữ liệu đi vào cấu trúc'],
          ['<code>?</code>', 'Chỉ ra Object', 'Không', 'Không quan tâm kiểu'],
        ]),
        tip('Ghi nhớ <strong>PECS</strong>: Producer Extends, Consumer Super. Ví dụ <code>Collections.copy(List&lt;? super T&gt; dest, List&lt;? extends T&gt; src)</code>.'),

        h('5. Type erasure — giới hạn cần biết'),
        p('Thông tin kiểu generic bị xoá sau khi biên dịch, nên lúc chạy <code>List&lt;String&gt;</code> và <code>List&lt;Integer&gt;</code> đều chỉ là <code>List</code>. Hệ quả:'),
        ul([
          'Không thể <code>new T()</code> hoặc <code>new T[10]</code>',
          'Không thể <code>obj instanceof List&lt;String&gt;</code> (chỉ <code>List&lt;?&gt;</code>)',
          'Không thể overload hai method chỉ khác nhau ở tham số generic (<code>f(List&lt;String&gt;)</code> và <code>f(List&lt;Integer&gt;)</code>)',
          'Không dùng được kiểu nguyên thủy làm tham số kiểu',
        ]),
      ],
      summary: [
        'Generics bắt lỗi kiểu lúc biên dịch và bỏ việc ép kiểu.',
        'Ràng buộc bằng <code>&lt;T extends …&gt;</code>; wildcard theo PECS.',
        'Hiểu type erasure để tránh các hạn chế khi viết thư viện.',
      ],
      exercises: [
        { title: 'Stack generic', desc: 'Viết <code>Stack&lt;T&gt;</code> với <code>push</code>, <code>pop</code>, <code>peek</code>, <code>isEmpty</code>, dùng <code>ArrayList</code> bên trong; <code>pop</code> trên stack rỗng ném exception thích hợp.', hint: 'Dùng <code>ArrayList&lt;T&gt;</code> và thao tác ở cuối danh sách.' },
        { title: 'Pair và các tiện ích', desc: 'Mở rộng <code>Pair&lt;A,B&gt;</code> với <code>swap</code>, <code>mapFirst</code>, <code>mapSecond</code> dùng <code>Function</code>.', hint: 'Signature: <code>&lt;C&gt; Pair&lt;C, B&gt; mapFirst(Function&lt;? super A, ? extends C&gt; f)</code>.' },
        { title: 'Cache&lt;K,V&gt;', desc: 'Viết cache đơn giản có <code>get(K, Function&lt;K,V&gt; loader)</code>: nếu chưa có thì gọi loader rồi lưu lại.', hint: '<code>Map.computeIfAbsent</code>.' },
      ],
      quiz: [
        { q: '<code>List&lt;Number&gt; l = new ArrayList&lt;Integer&gt;();</code> có biên dịch không?', options: ['Có, vì Integer là con của Number', 'Không, generics là bất biến', 'Có kèm cảnh báo', 'Chỉ khi dùng var'], answer: 1, explain: '<code>List&lt;Integer&gt;</code> không phải kiểu con của <code>List&lt;Number&gt;</code>. Dùng <code>List&lt;? extends Number&gt;</code> nếu muốn linh hoạt.' },
        { q: 'Nên dùng wildcard nào cho tham số mà method chỉ để ĐỌC phần tử kiểu Number?', options: ['<code>List&lt;? super Number&gt;</code>', '<code>List&lt;? extends Number&gt;</code>', '<code>List&lt;Object&gt;</code>', '<code>List&lt;?&gt;</code> và ép kiểu'], answer: 1, explain: 'Producer Extends: lấy dữ liệu ra thì dùng <code>? extends</code>.' },
        { q: 'Điều nào KHÔNG làm được do type erasure?', options: ['<code>new ArrayList&lt;T&gt;()</code>', '<code>new T()</code>', '<code>List&lt;T&gt; x = List.of()</code>', 'Gọi method generic'], answer: 1, explain: 'Lúc chạy không còn biết T là gì, nên không thể tạo object của T.' },
      ],
    },

    /* ───────────────────────── BÀI 13 ───────────────────────── */
    13: {
      time: '90 phút', level: 'Trung cấp',
      goals: [
        'Chọn đúng collection theo nhu cầu và độ phức tạp',
        'Sử dụng List, Set, Map, Deque, PriorityQueue thành thạo',
        'Tạo collection bất biến; hiểu SequencedCollection của Java 21',
        'Sắp xếp bằng Comparator; hiểu hợp đồng equals/hashCode với HashMap/HashSet',
      ],
      blocks: [
        h('1. Bức tranh tổng quát'),
        code(J`
Iterable
└── Collection
    ├── List   (có thứ tự, cho phép trùng)   ArrayList, LinkedList
    ├── Set    (không trùng)                 HashSet, LinkedHashSet, TreeSet
    └── Queue / Deque (hàng đợi)             ArrayDeque, PriorityQueue

Map (không thuộc Collection): cặp key → value   HashMap, LinkedHashMap, TreeMap
`, { lang: 'text' }),
        table(['Cấu trúc', 'Thứ tự', 'Truy cập / tìm', 'Thêm', 'Ghi chú'], [
          ['<code>ArrayList</code>', 'Chèn', 'get O(1), contains O(n)', 'Cuối: O(1) trung bình', 'Lựa chọn mặc định cho List'],
          ['<code>LinkedList</code>', 'Chèn', 'O(n)', 'Đầu/cuối O(1)', 'Hiếm khi tốt hơn ArrayDeque/ArrayList'],
          ['<code>HashSet</code>', 'Không', 'O(1)', 'O(1)', 'Cần equals/hashCode đúng'],
          ['<code>LinkedHashSet</code>', 'Chèn', 'O(1)', 'O(1)', 'Giữ thứ tự thêm vào'],
          ['<code>TreeSet</code>', 'Sắp xếp', 'O(log n)', 'O(log n)', 'Cần Comparable/Comparator'],
          ['<code>HashMap</code>', 'Không', 'O(1)', 'O(1)', 'Map phổ biến nhất'],
          ['<code>TreeMap</code>', 'Theo key', 'O(log n)', 'O(log n)', 'Duyệt theo thứ tự key'],
          ['<code>ArrayDeque</code>', 'Chèn', 'Đầu/cuối O(1)', 'O(1)', 'Dùng làm stack và queue'],
          ['<code>PriorityQueue</code>', 'Theo độ ưu tiên', 'peek O(1)', 'offer/poll O(log n)', 'Heap'],
        ]),

        h('2. List, Set'),
        code(J`
List<String> names = new ArrayList<>();
names.add("An");
names.add("Bình");
names.add(0, "Chi");                    // chèn vào đầu
names.remove("An");                     // xoá theo giá trị
names.get(0);                           // "Chi"
names.contains("Bình");                 // true
names.indexOf("Bình");                  // 1

Set<Integer> set = new HashSet<>(List.of(3, 1, 2, 3));   // {1, 2, 3}: loại trùng
set.add(2);                             // false: đã có

Set<String> sorted = new TreeSet<>(List.of("b", "a", "c"));   // [a, b, c]
`),

        h('3. Map'),
        code(J`
Map<String, Integer> freq = new HashMap<>();
for (String w : "a b a c b a".split(" ")) {
    freq.merge(w, 1, Integer::sum);            // đếm tần suất gọn gàng
}
// {a=3, b=2, c=1}  (thứ tự của HashMap không được đảm bảo)

freq.getOrDefault("z", 0);                     // 0
freq.putIfAbsent("d", 10);

// Gom nhóm: key → danh sách
Map<String, List<String>> byInitial = new TreeMap<>();
for (String n : List.of("An", "Anh", "Bình")) {
    byInitial.computeIfAbsent(n.substring(0, 1), k -> new ArrayList<>()).add(n);
}
// {A=[An, Anh], B=[Bình]}

for (Map.Entry<String, Integer> e : freq.entrySet()) {
    System.out.println(e.getKey() + " = " + e.getValue());
}
freq.forEach((k, v) -> System.out.println(k + " = " + v));
`),

        h('4. Collection bất biến và SequencedCollection'),
        code(J`
List<Integer> l = List.of(1, 2, 3);                 // bất biến, không chứa null
Set<String> s = Set.of("a", "b");
Map<String, Integer> m = Map.of("one", 1, "two", 2);
Map<String, Integer> big = Map.ofEntries(Map.entry("x", 1), Map.entry("y", 2));
List<Integer> copy = List.copyOf(mutableList);      // bản sao bất biến

// l.add(4);   → UnsupportedOperationException
`),
        warn('<code>Collections.unmodifiableList(x)</code> chỉ là "cửa sổ" nhìn vào <code>x</code>: nếu <code>x</code> đổi thì view đổi theo. <code>List.copyOf</code> mới là bản sao thật sự bất biến.'),
        p('Java 21 bổ sung <strong>SequencedCollection</strong>: mọi collection có thứ tự nay có API thống nhất cho phần tử đầu/cuối.'),
        code(J`
var list = new ArrayList<>(List.of(1, 2, 3));
list.getFirst();       // 1     (trước đây phải viết list.get(0))
list.getLast();        // 3     (trước đây list.get(list.size() - 1))
list.reversed();       // [3, 2, 1] — view đảo ngược
list.addFirst(0);      // [0, 1, 2, 3]
`),

        h('5. Duyệt và sửa an toàn'),
        code(J`
for (Integer n : list) {
    if (n % 2 == 0) list.remove(n);   // ConcurrentModificationException!
}

list.removeIf(n -> n % 2 == 0);        // đúng cách
list.replaceAll(n -> n * 10);
`),

        h('6. Sắp xếp với Comparator'),
        code(J`
record Person(String lastName, String firstName, int age) { }

var people = new ArrayList<>(List.of(
    new Person("Nguyễn", "An", 30),
    new Person("Trần", "Bình", 25),
    new Person("Nguyễn", "Chi", 41)));

people.sort(Comparator.comparing(Person::lastName)
                      .thenComparing(Person::age, Comparator.reverseOrder()));
// Nguyễn Chi (41), Nguyễn An (30), Trần Bình (25)

people.sort(Comparator.comparingInt(Person::age));       // theo tuổi tăng dần
`),

        h('7. Hàng đợi và ngăn xếp'),
        code(J`
Deque<Integer> stack = new ArrayDeque<>();
stack.push(1); stack.push(2);
stack.pop();                     // 2 (LIFO)

Queue<String> queue = new ArrayDeque<>();
queue.offer("a"); queue.offer("b");
queue.poll();                    // "a" (FIFO)

PriorityQueue<Integer> pq = new PriorityQueue<>(Comparator.reverseOrder());
pq.addAll(List.of(3, 9, 5));
pq.poll();                       // 9 (phần tử lớn nhất)
`),

        h('8. equals/hashCode với HashMap/HashSet'),
        p('<code>HashMap</code> dùng <code>hashCode</code> để chọn "ngăn", rồi dùng <code>equals</code> để so khớp. Nếu bạn dùng class riêng làm key mà không override đúng, bạn sẽ không bao giờ tìm lại được nó.'),
        code(J`
class BadKey {
    final int id;
    BadKey(int id) { this.id = id; }     // KHÔNG override equals/hashCode
}
var map = new HashMap<BadKey, String>();
map.put(new BadKey(1), "x");
map.get(new BadKey(1));                  // null — hai object khác nhau theo equals mặc định

record GoodKey(int id) { }               // record tự sinh equals/hashCode đúng
`),
        warn('Không dùng object <strong>khả biến</strong> làm key hoặc phần tử Set: nếu field tham gia <code>hashCode</code> thay đổi sau khi thêm vào, object sẽ "lạc" mất trong collection.'),
        tip('Chọn nhanh: danh sách → <code>ArrayList</code>; loại trùng → <code>HashSet</code> (giữ thứ tự: <code>LinkedHashSet</code>); tra cứu theo khoá → <code>HashMap</code>; cần sắp xếp theo key → <code>TreeMap</code>; stack/queue → <code>ArrayDeque</code>.'),
      ],
      summary: [
        'ArrayList, HashSet, HashMap, ArrayDeque là bộ bốn đáng nhớ đầu tiên.',
        '<code>List.of/Set.of/Map.of/copyOf</code> cho collection bất biến.',
        'Dùng <code>removeIf</code> để xoá khi duyệt; <code>merge</code>, <code>computeIfAbsent</code> cho Map.',
        'Key của Map phải bất biến và có equals/hashCode đúng (record rất hợp).',
      ],
      exercises: [
        { title: 'Top 5 từ phổ biến', desc: 'Đọc một đoạn văn, đếm số lần mỗi từ (không phân biệt hoa/thường, bỏ dấu câu) và in 5 từ xuất hiện nhiều nhất.', hint: 'Dùng <code>merge</code> để đếm; sắp xếp <code>entrySet()</code> theo value giảm dần.' },
        { title: 'Loại trùng giữ thứ tự', desc: 'Cho danh sách có phần tử trùng, trả về danh sách mới chỉ giữ lần xuất hiện đầu tiên theo đúng thứ tự.', hint: '<code>new ArrayList&lt;&gt;(new LinkedHashSet&lt;&gt;(list))</code>.' },
        { title: 'Kiểm tra ngoặc cân bằng', desc: 'Kiểm tra chuỗi chứa <code>()[]{}</code> có cân bằng không, ví dụ <code>"{[()]}"</code> đúng, <code>"([)]"</code> sai.', hint: 'Dùng <code>Deque</code> làm stack: gặp ngoặc mở thì push, gặp ngoặc đóng thì pop và so khớp.' },
        { title: 'LRU Cache', desc: 'Cài đặt cache giới hạn N phần tử, loại phần tử ít dùng gần đây nhất.', hint: 'Kế thừa <code>LinkedHashMap</code> với <code>accessOrder = true</code> và ghi đè <code>removeEldestEntry</code>.' },
      ],
      quiz: [
        { q: 'Cách đúng để xoá các số chẵn khỏi list khi duyệt?', options: ['Dùng for-each và <code>list.remove</code>', 'Dùng <code>list.removeIf(n -> n % 2 == 0)</code>', 'Gọi <code>list.clear()</code>', 'Không thể làm được'], answer: 1, explain: 'Sửa list trong for-each gây <code>ConcurrentModificationException</code>. <code>removeIf</code> an toàn.' },
        { q: 'Vì sao dùng class thường (không override equals/hashCode) làm key của HashMap lại không tìm lại được?', options: ['HashMap không nhận class tự định nghĩa', 'equals/hashCode mặc định dựa trên địa chỉ nên hai object "bằng nhau" về dữ liệu vẫn khác nhau', 'Do key phải là String', 'Do lỗi của JVM'], answer: 1, explain: 'Mặc định so sánh theo tham chiếu. Hãy override cả hai hoặc dùng record.' },
        { q: '<code>List.of(1,2,3).add(4)</code> sẽ?', options: ['Thêm thành công', 'Ném UnsupportedOperationException', 'Trả về false', 'Lỗi biên dịch'], answer: 1, explain: '<code>List.of</code> trả về list bất biến; mọi thao tác sửa đều ném <code>UnsupportedOperationException</code>.' },
        { q: 'Cấu trúc nào hợp nhất để cài stack (LIFO)?', options: ['<code>ArrayDeque</code>', '<code>Vector</code>', '<code>TreeSet</code>', '<code>HashMap</code>'], answer: 0, explain: '<code>ArrayDeque</code> với push/pop là lựa chọn khuyến nghị thay cho lớp <code>Stack</code> cũ.' },
      ],
    },

    /* ───────────────────────── BÀI 14 ───────────────────────── */
    14: {
      time: '75 phút', level: 'Trung cấp',
      goals: [
        'Viết lambda và gán vào functional interface',
        'Thuộc các functional interface chuẩn: Function, Predicate, Supplier, Consumer…',
        'Dùng 4 dạng method reference',
        'Hiểu closure và quy tắc "effectively final"',
        'Nhận ra lambda trong code Spring',
      ],
      blocks: [
        h('1. Functional interface và lambda'),
        p('<strong>Functional interface</strong> là interface có đúng một method trừu tượng. <strong>Lambda</strong> là cách viết ngắn gọn cho một cài đặt của nó.'),
        code(J`
// Cách cũ: anonymous class
Comparator<String> byLength = new Comparator<>() {
    @Override
    public int compare(String a, String b) {
        return Integer.compare(a.length(), b.length());
    }
};

// Lambda
Comparator<String> byLength2 = (a, b) -> Integer.compare(a.length(), b.length());

// Method reference gọn hơn nữa
Comparator<String> byLength3 = Comparator.comparingInt(String::length);
`),
        table(['Interface', 'Method', 'Ý nghĩa'], [
          ['<code>Function&lt;T,R&gt;</code>', '<code>R apply(T)</code>', 'Biến đổi T → R'],
          ['<code>BiFunction&lt;T,U,R&gt;</code>', '<code>R apply(T, U)</code>', 'Hai tham số'],
          ['<code>UnaryOperator&lt;T&gt;</code>', '<code>T apply(T)</code>', 'Function T → T'],
          ['<code>BinaryOperator&lt;T&gt;</code>', '<code>T apply(T, T)</code>', 'Gộp hai giá trị cùng kiểu'],
          ['<code>Predicate&lt;T&gt;</code>', '<code>boolean test(T)</code>', 'Điều kiện'],
          ['<code>Supplier&lt;T&gt;</code>', '<code>T get()</code>', 'Cung cấp giá trị, không nhận gì'],
          ['<code>Consumer&lt;T&gt;</code>', '<code>void accept(T)</code>', 'Tiêu thụ giá trị, không trả về'],
          ['<code>Runnable</code> / <code>Callable&lt;V&gt;</code>', '<code>run()</code> / <code>V call()</code>', 'Tác vụ (đa luồng)'],
        ]),
        code(J`
Function<String, Integer> len = s -> s.length();
Predicate<String> isEmpty = String::isEmpty;
Supplier<List<String>> factory = ArrayList::new;
Consumer<String> printer = System.out::println;
BiFunction<Integer, Integer, Integer> add = Integer::sum;

len.apply("java");                  // 4
isEmpty.negate().test("x");         // true
len.andThen(n -> n * 2).apply("ab");   // 4
Predicate<String> p = isEmpty.negate().and(s -> s.length() < 5);
`),

        h('2. Bốn dạng method reference'),
        table(['Dạng', 'Ví dụ', 'Tương đương lambda'], [
          ['Static method', '<code>Integer::parseInt</code>', '<code>s -> Integer.parseInt(s)</code>'],
          ['Instance của object cụ thể', '<code>System.out::println</code>', '<code>x -> System.out.println(x)</code>'],
          ['Instance của kiểu (tham số đầu là receiver)', '<code>String::length</code>', '<code>s -> s.length()</code>'],
          ['Constructor', '<code>ArrayList::new</code>', '<code>() -> new ArrayList&lt;&gt;()</code>'],
        ]),

        h('3. Tự định nghĩa functional interface'),
        code(J`
@FunctionalInterface
public interface Validator<T> {
    boolean validate(T value);

    default Validator<T> and(Validator<T> other) {
        return v -> validate(v) && other.validate(v);
    }
}

Validator<String> notBlank = s -> !s.isBlank();
Validator<String> shortText = s -> s.length() <= 10;
Validator<String> ok = notBlank.and(shortText);
ok.validate("hello");        // true
`),

        h('4. Closure và effectively final'),
        p('Lambda có thể dùng biến cục bộ của method bao quanh, nhưng biến đó phải là <strong>final hoặc effectively final</strong> (không bị gán lại).'),
        code(J`
int base = 10;
Function<Integer, Integer> addBase = x -> x + base;   // OK: base không đổi

// base++;      // nếu thêm dòng này, lambda ở trên sẽ lỗi biên dịch

// Cần thay đổi trạng thái? Dùng AtomicInteger hoặc hứng kết quả qua stream
var counter = new java.util.concurrent.atomic.AtomicInteger();
list.forEach(x -> counter.incrementAndGet());
`),

        h('5. Lambda thay cho Strategy pattern'),
        code(J`
Map<String, BinaryOperator<Integer>> ops = Map.of(
    "+", Integer::sum,
    "-", (a, b) -> a - b,
    "*", (a, b) -> a * b);

int result = ops.get("*").apply(6, 7);      // 42
`),
        note('Bạn sẽ gặp lambda khắp nơi trong Spring: <code>http.authorizeHttpRequests(auth -> auth.anyRequest().authenticated())</code>, <code>RowMapper</code>, <code>TransactionTemplate.execute(status -> …)</code>, và cả stream ở bài sau.'),
      ],
      summary: [
        'Lambda = cài đặt ngắn gọn của functional interface.',
        'Biết 8 interface chuẩn là đủ cho 95% trường hợp.',
        'Method reference làm code đọc như văn xuôi.',
        'Biến bắt được trong lambda phải effectively final.',
      ],
      exercises: [
        { title: 'Bộ kiểm tra hợp lệ', desc: 'Dùng <code>Validator</code> ở trên, viết các validator cho email, mật khẩu (≥ 8 ký tự, có số) và kết hợp chúng bằng <code>and</code>/<code>or</code>/<code>negate</code>.', hint: 'Thêm default method <code>or</code> và <code>negate</code> vào interface.' },
        { title: 'Memoize', desc: 'Viết <code>static &lt;T,R&gt; Function&lt;T,R&gt; memoize(Function&lt;T,R&gt; f)</code> trả về hàm lưu cache kết quả. Thử với hàm Fibonacci chậm.', hint: 'Dùng <code>HashMap</code> và <code>computeIfAbsent</code> (cẩn thận đệ quy với computeIfAbsent trong cùng map).' },
        { title: 'Event bus nhỏ', desc: 'Viết <code>EventBus</code> có <code>subscribe(String topic, Consumer&lt;String&gt; handler)</code> và <code>publish(topic, message)</code>.', hint: '<code>Map&lt;String, List&lt;Consumer&lt;String&gt;&gt;&gt;</code>.' },
      ],
      quiz: [
        { q: 'Interface nào KHÔNG phải functional interface?', options: ['<code>Runnable</code>', '<code>Comparator&lt;T&gt;</code>', '<code>List&lt;T&gt;</code>', '<code>Supplier&lt;T&gt;</code>'], answer: 2, explain: '<code>List</code> có rất nhiều method trừu tượng nên không dùng được với lambda.' },
        { q: '<code>String::length</code> tương đương lambda nào?', options: ['<code>() -> length()</code>', '<code>s -> s.length()</code>', '<code>s -> String.length(s, s)</code>', '<code>(a, b) -> a.length()</code>'], answer: 1, explain: 'Dạng "instance method của kiểu": tham số đầu tiên là receiver.' },
        { q: 'Vì sao đoạn sau lỗi? <code>int n = 0; list.forEach(x -> n++);</code>', options: ['forEach không nhận lambda', 'Biến n không effectively final', 'Thiếu kiểu của x', 'n phải là static'], answer: 1, explain: 'Lambda chỉ bắt được biến không bị gán lại. Dùng <code>AtomicInteger</code> hoặc stream/reduction.' },
      ],
    },

    /* ───────────────────────── BÀI 15 ───────────────────────── */
    15: {
      time: '100 phút', level: 'Trung cấp',
      goals: [
        'Xây dựng stream pipeline: nguồn → thao tác trung gian → thao tác kết thúc',
        'Dùng Collectors để gom nhóm, đếm, nối chuỗi, chuyển thành Map',
        'Dùng Optional đúng cách và biết các bẫy của nó',
        'Làm quen Stream Gatherers (Java 24+): window, scan, fold, mapConcurrent',
      ],
      blocks: [
        h('1. Cấu trúc của một pipeline'),
        p('Stream không lưu dữ liệu: nó mô tả một chuỗi xử lý. Có ba phần: <strong>nguồn</strong> (<code>list.stream()</code>), các <strong>thao tác trung gian</strong> (lười: <code>filter</code>, <code>map</code>, <code>sorted</code>…), và một <strong>thao tác kết thúc</strong> (<code>toList</code>, <code>collect</code>, <code>count</code>… mới thật sự chạy).'),
        code(J`
record Product(String name, String category, double price, int stock) { }

List<Product> products = List.of(
    new Product("Laptop", "Điện tử", 1500, 5),
    new Product("Chuột",  "Điện tử", 20,   100),
    new Product("Bàn",    "Nội thất", 150, 10),
    new Product("Ghế",    "Nội thất", 90,  0));
`, { title: 'Dữ liệu mẫu cho cả bài' }),
        code(J`
// Tên sản phẩm còn hàng, sắp theo alphabet
List<String> names = products.stream()
    .filter(p -> p.stock() > 0)
    .map(Product::name)
    .sorted()
    .toList();                                   // [Bàn, Chuột, Laptop]

// Tổng giá trị kho
double total = products.stream()
    .mapToDouble(p -> p.price() * p.stock())
    .sum();

// Sản phẩm đắt nhất
Optional<Product> priciest = products.stream()
    .max(Comparator.comparingDouble(Product::price));

boolean anyOut = products.stream().anyMatch(p -> p.stock() == 0);   // true
`),
        table(['Trung gian', 'Kết thúc'], [
          ['<code>filter</code>, <code>map</code>, <code>flatMap</code>, <code>distinct</code>, <code>sorted</code>, <code>limit</code>, <code>skip</code>, <code>peek</code>, <code>takeWhile</code>', '<code>toList</code>, <code>collect</code>, <code>forEach</code>, <code>count</code>, <code>reduce</code>, <code>min/max</code>, <code>anyMatch/allMatch/noneMatch</code>, <code>findFirst</code>'],
        ]),

        h('2. Collectors'),
        code(J`
// Gom nhóm
Map<String, List<Product>> byCategory = products.stream()
    .collect(Collectors.groupingBy(Product::category));

Map<String, Long> countByCategory = products.stream()
    .collect(Collectors.groupingBy(Product::category, Collectors.counting()));

Map<String, Double> avgPrice = products.stream()
    .collect(Collectors.groupingBy(Product::category, Collectors.averagingDouble(Product::price)));

// Chia làm hai nhóm
Map<Boolean, List<Product>> inStock = products.stream()
    .collect(Collectors.partitioningBy(p -> p.stock() > 0));

// Nối chuỗi
String joined = products.stream().map(Product::name)
    .collect(Collectors.joining(", ", "[", "]"));      // [Laptop, Chuột, Bàn, Ghế]

// Thành Map (key không được trùng, nếu không sẽ ném exception)
Map<String, Double> priceByName = products.stream()
    .collect(Collectors.toMap(Product::name, Product::price));
`),

        h('3. flatMap, reduce, stream số'),
        code(J`
List<List<Integer>> nested = List.of(List.of(1, 2), List.of(3), List.of(4, 5));
List<Integer> flat = nested.stream().flatMap(List::stream).toList();   // [1, 2, 3, 4, 5]

int sum = IntStream.rangeClosed(1, 100).sum();                          // 5050
int product = Stream.of(1, 2, 3, 4).reduce(1, (a, b) -> a * b);        // 24

IntSummaryStatistics stats = products.stream()
    .mapToInt(Product::stock).summaryStatistics();
stats.getMax(); stats.getAverage();
`),
        warn('Ba lưu ý: (1) một stream chỉ dùng được <strong>một lần</strong>, dùng lại sẽ ném <code>IllegalStateException</code>. (2) Không sửa nguồn dữ liệu hoặc biến bên ngoài trong pipeline (side-effect). (3) <code>parallelStream()</code> chỉ nên dùng khi đã đo đạc và dữ liệu thật lớn; mặc định đừng dùng.'),

        h('4. Optional'),
        p('<code>Optional&lt;T&gt;</code> biểu diễn "có thể không có giá trị" cho <strong>kiểu trả về</strong> của method.'),
        code(J`
Optional<String> opt = Optional.ofNullable(findName());

String n = opt.map(String::strip)
              .filter(s -> !s.isBlank())
              .orElse("Ẩn danh");

opt.ifPresentOrElse(
    name -> System.out.println("Xin chào " + name),
    () -> System.out.println("Chưa có tên"));

User u = repo.findById(id).orElseThrow(() -> new UserNotFoundException(id));
`),
        warn('Đừng dùng <code>Optional</code> làm field, tham số, hay phần tử collection. Đừng gọi <code>get()</code> mà không kiểm tra. <code>orElse(x)</code> luôn tính <code>x</code>, nếu việc tính tốn kém hay có tác dụng phụ hãy dùng <code>orElseGet(() -> …)</code>.'),

        h('5. Stream Gatherers (Java 24+)'),
        p('Stream chuẩn thiếu một số thao tác trung gian như cửa sổ trượt hay tính tích luỹ. <code>Gatherer</code> (<code>JEP 485</code>, chính thức từ Java 24) cho phép thêm thao tác trung gian tuỳ biến, kèm sẵn các gatherer thường dùng trong <code>Gatherers</code>:'),
        code(J`
import java.util.stream.Gatherers;

Stream.of(1, 2, 3, 4, 5).gather(Gatherers.windowFixed(2)).toList();
// [[1, 2], [3, 4], [5]]

Stream.of(1, 2, 3, 4, 5).gather(Gatherers.windowSliding(3)).toList();
// [[1, 2, 3], [2, 3, 4], [3, 4, 5]]      → trung bình trượt

Stream.of(1, 2, 3, 4).gather(Gatherers.scan(() -> 0, Integer::sum)).toList();
// [1, 3, 6, 10]                          → tổng tích luỹ

Stream.of(1, 2, 3, 4).gather(Gatherers.fold(() -> 0, Integer::sum)).toList();
// [10]                                    → gộp thành một phần tử
`),
        note('<code>Gatherers.mapConcurrent(n, fn)</code> chạy <code>fn</code> song song tối đa n tác vụ bằng virtual thread (bài 19), rất tiện để gọi nhiều API ngoài mà vẫn giữ thứ tự kết quả.'),
      ],
      summary: [
        'Pipeline: nguồn → trung gian (lười) → kết thúc (chạy thật).',
        '<code>Collectors.groupingBy/partitioningBy/joining/toMap</code> giải quyết đa số bài toán tổng hợp.',
        'Optional chỉ cho kiểu trả về; tránh <code>get()</code> trần.',
        'Gatherers bổ sung cửa sổ, scan, fold, mapConcurrent.',
      ],
      exercises: [
        { title: 'Báo cáo sản phẩm', desc: 'Với danh sách <code>Product</code>: in tổng giá trị kho theo từng danh mục, sản phẩm đắt nhất mỗi danh mục và danh sách sản phẩm hết hàng.', hint: '<code>groupingBy(category, summingDouble(...))</code> và <code>groupingBy(..., maxBy(...))</code>.' },
        { title: 'Top 3 từ', desc: 'Dùng stream để đếm tần suất từ trong một văn bản và lấy 3 từ phổ biến nhất.', hint: '<code>Arrays.stream(text.split("\\\\W+"))</code>, <code>groupingBy(w, counting())</code>, rồi <code>entrySet().stream().sorted(...)</code>.' },
        { title: 'Trung bình trượt', desc: 'Với dãy giá cổ phiếu 10 ngày, tính trung bình trượt cửa sổ 3 ngày bằng <code>Gatherers.windowSliding</code>.', hint: 'Sau gather, <code>map(w -> w.stream().mapToDouble(d -> d).average().orElse(0))</code>.' },
        { title: 'Làm phẳng đơn hàng', desc: 'Cho <code>Order(id, List&lt;Item&gt;)</code>, tạo danh sách tất cả <code>Item</code> duy nhất đã bán và tổng số lượng theo từng tên mặt hàng.', hint: '<code>flatMap(o -> o.items().stream())</code> rồi <code>groupingBy</code> + <code>summingInt</code>.' },
      ],
      quiz: [
        { q: 'Khi nào pipeline stream thực sự chạy?', options: ['Khi gọi <code>filter</code>', 'Khi gọi <code>map</code>', 'Khi gọi một thao tác kết thúc như <code>toList()</code>', 'Ngay khi tạo stream'], answer: 2, explain: 'Thao tác trung gian là lười (lazy); chỉ thao tác kết thúc mới kích hoạt xử lý.' },
        { q: '<code>Collectors.toMap(Product::category, Product::name)</code> với hai sản phẩm cùng category sẽ?', options: ['Giữ sản phẩm đầu tiên', 'Giữ sản phẩm cuối', 'Ném IllegalStateException vì trùng key', 'Gộp thành list'], answer: 2, explain: 'Cần truyền thêm merge function nếu key có thể trùng, hoặc dùng <code>groupingBy</code>.' },
        { q: 'Dùng <code>Optional</code> ở đâu là phù hợp nhất?', options: ['Làm field của entity', 'Làm tham số method', 'Làm kiểu trả về của method có thể không có kết quả', 'Làm phần tử trong List'], answer: 2, explain: 'Optional được thiết kế cho kiểu trả về nhằm buộc người gọi xử lý trường hợp "không có".' },
        { q: '<code>Stream.of(1,2,3,4,5).gather(Gatherers.windowFixed(2)).toList()</code> cho kết quả?', options: ['[[1, 2], [3, 4], [5]]', '[[1, 2], [2, 3], [3, 4], [4, 5]]', '[3, 7, 5]', '[1, 2, 3, 4, 5]'], answer: 0, explain: '<code>windowFixed</code> chia thành các cửa sổ không chồng nhau, cửa sổ cuối có thể ngắn hơn. Cửa sổ trượt là <code>windowSliding</code>.' },
      ],
    },

  });
})();
