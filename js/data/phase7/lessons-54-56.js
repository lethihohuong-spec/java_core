(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 54 ───────────────────────── */
    54: {
      time: '110 phút', level: 'Nâng cao',
      goals: [
        'Chọn đúng giữa polling, Server-Sent Events (SSE) và WebSocket cho từng bài toán',
        'Viết endpoint SSE bằng SseEmitter, quản lý vòng đời kết nối, timeout và heartbeat',
        'Dựng WebSocket với WebSocketHandler và hiểu STOMP/broker ở mức cơ bản',
        'Xử lý xác thực, mở rộng nhiều instance và các cạm bẫy khi giữ kết nối lâu dài',
      ],
      blocks: [
        h('1. Khi server cần "đẩy" dữ liệu xuống client'),
        p('HTTP truyền thống là hỏi–đáp: client hỏi, server trả lời. Nhưng thủ thư muốn thấy <em>ngay lập tức</em> khi có khoản mượn mới, mà không phải bấm tải lại. Có ba cách:'),
        table(['Cách', 'Cơ chế', 'Hướng', 'Dùng khi'], [
          ['<strong>Polling</strong>', 'Client gọi lặp lại mỗi N giây', 'Client → server', 'Đơn giản; cập nhật không cần tức thì; ít client'],
          ['<strong>SSE</strong> (Server-Sent Events)', 'Một kết nối HTTP mở lâu, server ghi từng sự kiện (<code>text/event-stream</code>)', '<strong>Một chiều</strong> server → client', 'Thông báo, dòng sự kiện, tiến độ, bảng điều khiển trực tiếp'],
          ['<strong>WebSocket</strong>', 'Nâng cấp kết nối HTTP lên kênh hai chiều', '<strong>Hai chiều</strong>', 'Chat, trò chơi, cộng tác, dữ liệu tần suất cao hai phía'],
        ]),
        tip('Hầu hết nhu cầu "cập nhật trực tiếp" chỉ cần <strong>một chiều</strong>, nên SSE đơn giản hơn nhiều: là HTTP thường, tự kết nối lại, đi qua proxy/CDN dễ hơn, dùng <code>EventSource</code> có sẵn trong trình duyệt. Chỉ chọn WebSocket khi client cũng gửi dữ liệu thường xuyên.'),

        h('2. SSE với SseEmitter'),
        code(J`
@RestController
class EventsController {

    private final LiveFeed feed;
    EventsController(LiveFeed feed) { this.feed = feed; }

    @GetMapping(path = "/api/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    SseEmitter subscribe() {
        return feed.register();
    }
}

@Component
class LiveFeed {

    private final Set<SseEmitter> emitters = ConcurrentHashMap.newKeySet();

    SseEmitter register() {
        var emitter = new SseEmitter(0L);                    // 0 = không timeout phía Spring (hãy có heartbeat, xem dưới)
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        return emitter;
    }

    void publish(String eventName, Object data) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name(eventName).id(UUID.randomUUID().toString()).data(data));
            } catch (IOException | IllegalStateException ex) {
                emitters.remove(emitter);                    // client đã ngắt: dọn
            }
        }
    }

    @Scheduled(fixedRate = 15_000)                           // heartbeat giữ kết nối sống qua proxy
    void heartbeat() {
        for (SseEmitter emitter : emitters) {
            try { emitter.send(SseEmitter.event().comment("keep-alive")); }
            catch (IOException | IllegalStateException ex) { emitters.remove(emitter); }
        }
    }
}

// Phát sự kiện sau khi giao dịch commit (bài 41)
@Component
class LoanFeedListener {
    private final LiveFeed feed;
    LoanFeedListener(LiveFeed feed) { this.feed = feed; }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(LoanCreated event) { feed.publish("loan-created", event); }
}
`, { title: 'SSE: nguồn phát và đăng ký' }),
        code(J`
// Phía trình duyệt
const source = new EventSource("/api/events");
source.addEventListener("loan-created", (e) => console.log(JSON.parse(e.data)));
source.onerror = () => console.log("mất kết nối, trình duyệt sẽ tự kết nối lại");
`, { lang: 'bash', title: 'JavaScript (EventSource)' }),
        ul([
          '<strong>Vòng đời:</strong> luôn đăng ký <code>onCompletion/onTimeout/onError</code> để loại emitter khỏi danh sách, nếu không bạn rò rỉ bộ nhớ và gửi vào kết nối đã chết.',
          '<strong>Heartbeat:</strong> proxy/load balancer thường cắt kết nối im lặng sau 30–60 giây. Gửi comment định kỳ (<code>: keep-alive</code>) để giữ kết nối.',
          '<strong>Kết nối lại có thứ tự:</strong> trình duyệt tự gửi header <code>Last-Event-ID</code> khi nối lại; nếu cần không mất sự kiện, hãy lưu sự kiện gần đây (có <code>id</code>) và phát lại từ id đó.',
          '<strong>Chặn luồng:</strong> mỗi kết nối SSE giữ một luồng/emitter lâu dài. Với MVC thông thường, hàng nghìn kết nối đòi hỏi cấu hình cẩn thận; virtual threads (bài 58) hoặc WebFlux (<code>Flux&lt;ServerSentEvent&gt;</code>, bài 53) giảm bớt vấn đề.',
          '<strong>Xác thực:</strong> <code>EventSource</code> của trình duyệt <em>không cho đặt header</em> <code>Authorization</code>. Dùng cookie phiên (nhớ CSRF/CORS, bài 49), hoặc thư viện dựa trên <code>fetch</code> để gửi Bearer token, hoặc cấp một token ngắn hạn dùng một lần trong query (cẩn thận lộ log).',
          '<strong>Phân quyền theo sự kiện:</strong> chỉ phát cho người được phép thấy (ví dụ hội viên chỉ nhận sự kiện của chính mình): lưu <code>sub</code> cùng emitter.',
        ]),
        note('Với <code>SseEmitter</code>, framework xử lý kết nối bất đồng bộ nên luồng của servlet không bị giữ trong lúc chờ; nhưng bạn vẫn phải tự quản lý số lượng emitter và việc ghi từ nhiều luồng (<code>send</code> không an toàn khi gọi đồng thời trên cùng một emitter: đồng bộ hoá hoặc dùng một hàng đợi theo emitter).'),

        h('3. WebSocket'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-websocket</artifactId>
</dependency>
`, { lang: 'xml' }),
        code(J`
GET /chat HTTP/1.1
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: …
Origin: https://library.example.com

HTTP/1.1 101 Switching Protocols          ← từ đây là kênh hai chiều trên cùng kết nối TCP
`, { lang: 'text', title: 'Bắt tay (handshake) WebSocket' }),
        code(J`
public class ChatHandler extends TextWebSocketHandler {

    private final Set<WebSocketSession> sessions = ConcurrentHashMap.newKeySet();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) { sessions.add(session); }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        for (WebSocketSession s : sessions) {
            if (s.isOpen()) {
                synchronized (s) { s.sendMessage(new TextMessage(message.getPayload())); }       // sendMessage không an toàn đa luồng
            }
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) { sessions.remove(session); }
}

@Configuration
@EnableWebSocket
class WebSocketConfig implements WebSocketConfigurer {

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(new ChatHandler(), "/ws/chat")
                .setAllowedOrigins("https://library.example.com");        // KIỂM SOÁT origin: WebSocket không theo CORS thông thường
    }
}
`, { title: 'WebSocket thuần' }),
        warn('<strong>WebSocket không áp dụng CORS</strong> như request HTTP thường: trình duyệt cho phép mọi trang mở kết nối tới server của bạn. Nếu dùng cookie xác thực, kẻ tấn công có thể mở kết nối từ trang độc hại (<em>Cross-Site WebSocket Hijacking</em>). <strong>Luôn kiểm tra <code>Origin</code></strong> (<code>setAllowedOrigins</code> với danh sách cụ thể) và xác thực người dùng trong bước handshake.'),
        h3('STOMP: giao thức nhắn tin trên WebSocket'),
        p('WebSocket thuần chỉ truyền byte/văn bản: bạn tự định nghĩa mọi thứ. <strong>STOMP</strong> là giao thức nhắn tin đơn giản chạy bên trên, cho bạn khái niệm <em>đích (destination)</em>, đăng ký (<code>SUBSCRIBE</code>), gửi (<code>SEND</code>) và một <em>message broker</em> tích hợp để phát tin tới nhiều người đăng ký:'),
        code(J`
@Configuration
@EnableWebSocketMessageBroker
class StompConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");                      // broker trong bộ nhớ (một instance)
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins("https://library.example.com");
    }
}

@Controller
class ChatController {
    @MessageMapping("/chat")                                        // client gửi tới /app/chat
    @SendTo("/topic/messages")                                      // phát tới mọi người đăng ký /topic/messages
    ChatMessage handle(ChatMessage message, Principal principal) {
        return new ChatMessage(principal.getName(), message.text());
    }
}
`),
        note('Chi tiết đầy đủ của STOMP (broker ngoài như RabbitMQ, tin nhắn tới từng người dùng bằng <code>SimpMessagingTemplate.convertAndSendToUser</code>, bảo mật bằng Spring Security) nằm ở phần "STOMP" của tài liệu WebSocket Spring Framework; hãy đối chiếu tài liệu Spring 7 khi áp dụng.'),

        h('4. Mở rộng và vận hành'),
        table(['Vấn đề', 'Giải thích', 'Hướng xử lý'], [
          ['<strong>Nhiều instance</strong>', 'Kết nối của client nằm ở <em>một</em> instance; sự kiện xảy ra ở instance khác thì client không nhận được', 'Chuyển sự kiện qua <strong>broker chung</strong> (Redis Pub/Sub, Kafka, RabbitMQ) để mọi instance đều nhận và phát cho client đang kết nối với nó'],
          ['<strong>Cân bằng tải</strong>', 'Kết nối dài; WebSocket cần hỗ trợ nâng cấp giao thức', 'Cấu hình proxy cho phép <code>Upgrade</code>, tăng thời gian chờ nhàn rỗi; sticky session cho STOMP broker trong bộ nhớ'],
          ['<strong>Triển khai mới</strong>', 'Tắt instance cũ làm đứt mọi kết nối', 'Client phải <strong>tự kết nối lại</strong> có backoff + jitter (bài 52); tránh "đàn trâu" nối lại cùng lúc'],
          ['<strong>Tài nguyên</strong>', 'Mỗi kết nối tốn bộ nhớ, bộ mô tả file', 'Đo, đặt giới hạn số kết nối, đóng kết nối nhàn rỗi'],
          ['<strong>Tin nhắn lớn / chậm</strong>', 'Client chậm làm hàng đợi gửi phình to', 'Giới hạn kích thước, đặt <code>sendTimeLimit</code>/<code>sendBufferSizeLimit</code>, ngắt client quá chậm'],
        ]),
        code(J`
Instance A ◄─── client 1                       Redis Pub/Sub (hoặc Kafka/RabbitMQ)
Instance B ◄─── client 2        sự kiện xảy ra ở A ──► publish "loan-created" ──► A và B cùng nhận
                                                       → A gửi cho client 1, B gửi cho client 2
`, { lang: 'text' }),
        tip('Đặt <strong>logic phát sự kiện sau commit</strong> (<code>@TransactionalEventListener(AFTER_COMMIT)</code>) và coi SSE/WebSocket là kênh <em>giao hàng</em> có thể mất: client luôn phải có cách lấy lại trạng thái đúng (gọi API lấy dữ liệu hiện tại khi nối lại). Đừng coi sự kiện đẩy xuống là nguồn sự thật.'),
      ],
      summary: [
        'Polling đơn giản; SSE một chiều qua HTTP (nên là mặc định); WebSocket hai chiều khi thật sự cần.',
        '<code>SseEmitter</code>: quản lý danh sách và dọn emitter, heartbeat, <code>id</code> để nối lại; <code>EventSource</code> không gửi được header Authorization.',
        'WebSocket: kiểm tra <code>Origin</code> và xác thực ở handshake; STOMP thêm đích và broker.',
        'Nhiều instance cần broker chung; client phải tự nối lại và lấy lại trạng thái.',
      ],
      exercises: [
        { title: 'Bảng điều khiển thủ thư (SSE)', desc: 'Thêm <code>GET /api/events</code> phát sự kiện <code>loan-created</code> và <code>loan-returned</code> sau commit. Dựng một trang HTML dùng <code>EventSource</code> hiển thị trực tiếp. Mở hai tab và kiểm tra cả hai nhận sự kiện.', hint: 'Cần CORS nếu trang HTML phục vụ từ cổng khác (bài 49).' },
        { title: 'Heartbeat và dọn dẹp', desc: 'Tắt heartbeat và quan sát kết nối bị proxy cắt (dùng một proxy cục bộ có timeout ngắn); bật lại. Đóng tab trình duyệt và xác nhận emitter bị loại khỏi danh sách (log kích thước).', hint: 'Dùng <code>onCompletion</code>/<code>onError</code> để ghi log.' },
        { title: 'Chat WebSocket có kiểm soát origin', desc: 'Dựng <code>ChatHandler</code> thuần, chỉ cho phép origin của bạn. Từ một trang ở origin khác, thử kết nối và quan sát bị từ chối (HTTP 403 ở handshake).', hint: '<code>setAllowedOrigins(...)</code>; thử với <code>wscat</code> hoặc trang HTML.' },
        { title: 'Hai instance', desc: 'Chạy hai instance của API (cổng 8080 và 8081) cùng dùng Redis. Dùng Redis Pub/Sub để khi một khoản mượn được tạo ở instance A, client đang nghe SSE ở instance B vẫn nhận sự kiện.', hint: '<code>StringRedisTemplate.convertAndSend</code> + <code>RedisMessageListenerContainer</code>.' },
      ],
      quiz: [
        { q: 'Khi nào nên chọn SSE thay vì WebSocket?', options: ['Khi cần hai chiều tần suất cao', 'Khi chỉ cần server đẩy dữ liệu một chiều xuống client', 'Khi dùng HTTP/3', 'Không bao giờ'], answer: 1, explain: 'SSE đơn giản hơn: HTTP thường, tự kết nối lại, qua proxy dễ hơn.' },
        { q: 'Vì sao cần heartbeat trên kết nối SSE?', options: ['Để nén dữ liệu', 'Proxy/load balancer thường cắt kết nối im lặng sau một thời gian', 'Để xác thực', 'Để bật CORS'], answer: 1, explain: 'Một comment định kỳ giữ kết nối sống.' },
        { q: 'Rủi ro của WebSocket dùng cookie mà không kiểm tra Origin?', options: ['Chậm', 'Trang độc hại ở origin khác có thể mở kết nối thay mặt người dùng (Cross-Site WebSocket Hijacking)', 'Không có rủi ro', 'Lỗi biên dịch'], answer: 1, explain: 'WebSocket không bị CORS chặn: phải tự kiểm tra Origin.' },
        { q: 'Có hai instance của API, sự kiện xảy ra ở instance A nhưng client kết nối ở B. Giải pháp?', options: ['Không làm được', 'Dùng broker chung (Redis Pub/Sub, Kafka, RabbitMQ) để mọi instance nhận sự kiện', 'Chỉ chạy một instance mãi mãi', 'Dùng polling 1 mili-giây'], answer: 1, explain: 'Mỗi instance phát cho các client đang kết nối với nó.' },
      ],
    },

    /* ───────────────────────── BÀI 55 ───────────────────────── */
    55: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Hiểu vì sao dùng messaging (tách rời, bất đồng bộ, chịu lỗi) và đánh đổi của nó',
        'Phân biệt Kafka (log phân tán) và RabbitMQ (broker hàng đợi) để chọn đúng',
        'Gửi và nhận tin bằng KafkaTemplate/@KafkaListener và RabbitTemplate/@RabbitListener trong Spring Boot 4',
        'Xử lý lỗi: retry, dead-letter, consumer idempotent; hiểu at-least-once',
        'Kiểm thử với Testcontainers',
      ],
      blocks: [
        h('1. Vì sao messaging?'),
        p('Gọi đồng bộ bằng HTTP (bài 51) buộc người gọi <em>chờ</em> và <em>phụ thuộc</em> người nghe đang sống. <strong>Messaging</strong> đặt một <strong>broker</strong> ở giữa: bên gửi ghi tin vào broker rồi đi tiếp; bên nhận lấy tin khi sẵn sàng.'),
        code(J`
Đồng bộ:   LoanService ──HTTP──► NotificationService         (nếu notification chậm/hỏng → mượn sách cũng chậm/hỏng)

Bất đồng bộ: LoanService ──► [BROKER: topic loan-events] ──► NotificationService
                                                         ├─► AnalyticsService      (thêm người nghe mới không cần sửa LoanService)
                                                         └─► SearchIndexer
`, { lang: 'text' }),
        table(['Lợi ích', 'Cái giá'], [
          ['<strong>Tách rời</strong>: gửi không cần biết ai nhận, nhận không cần sống cùng lúc', 'Thêm một hệ thống phải vận hành, giám sát, bảo mật'],
          ['<strong>Giảm đỉnh tải</strong>: broker làm bộ đệm', '<strong>Nhất quán cuối cùng</strong> (eventual consistency): dữ liệu ở nơi nhận chậm hơn một chút'],
          ['<strong>Chịu lỗi</strong>: nhận hỏng thì tin vẫn nằm đó chờ xử lý lại', 'Debug khó hơn: luồng xử lý trải trên nhiều dịch vụ và thời điểm'],
          ['<strong>Mở rộng</strong>: thêm consumer để xử lý song song', 'Phải xử lý <em>tin trùng</em> và <em>thứ tự</em> (mục 5)'],
        ]),

        h('2. Kafka hay RabbitMQ?'),
        table(['', 'Apache Kafka', 'RabbitMQ'], [
          ['Mô hình', '<strong>Log phân tán bất biến</strong> chia theo partition; consumer tự giữ vị trí (offset)', '<strong>Hàng đợi</strong>: broker đẩy tin tới consumer, xoá khi đã xác nhận (ack)'],
          ['Lưu giữ tin', 'Giữ theo thời gian/dung lượng; <strong>đọc lại được</strong> (replay)', 'Xoá khi đã xử lý'],
          ['Thứ tự', 'Đảm bảo <em>trong một partition</em> (dùng key để cùng key vào cùng partition)', 'Theo hàng đợi (mất thứ tự khi có nhiều consumer/retry)'],
          ['Thông lượng', 'Rất cao (hàng trăm nghìn tin/giây)', 'Cao, thấp hơn Kafka'],
          ['Định tuyến', 'Đơn giản: topic + partition', '<strong>Phong phú</strong>: exchange (direct, topic, fanout, headers), binding'],
          ['Hợp với', 'Luồng sự kiện, event sourcing, phân tích, tích hợp dữ liệu', 'Hàng đợi công việc, RPC bất đồng bộ, định tuyến phức tạp, độ trễ thấp từng tin'],
        ]),
        tip('Quy tắc nhanh: <strong>"sự kiện đã xảy ra, ai quan tâm thì đọc (có thể đọc lại)" → Kafka</strong>; <strong>"việc cần làm, giao cho một worker và xoá khi xong" → RabbitMQ</strong>. Với đội nhỏ chỉ cần vài tác vụ nền đơn giản, đôi khi một bảng <code>jobs</code> trong PostgreSQL + <code>FOR UPDATE SKIP LOCKED</code> là đủ.'),

        h('3. Kafka với Spring Boot'),
        code(J`
docker run -d --name kafka -p 9092:9092 apache/kafka:latest          # broker một nút, chế độ KRaft, cho phát triển
`, { lang: 'bash' }),
        code(J`
spring:
  kafka:
    bootstrap-servers: localhost:9092
    consumer:
      group-id: library-notifications                  # các consumer cùng group chia nhau partition
      auto-offset-reset: earliest                      # nhóm mới đọc từ đầu (tên thuộc tính: kiểm tra phụ lục của Boot)
    producer:
      acks: all                                        # chờ tất cả bản sao xác nhận (bền vững hơn)
      properties:
        enable.idempotence: true                       # producer không tạo tin trùng khi tự retry
`, { lang: 'yaml' }),
        note('Tên starter Kafka (<code>spring-boot-starter-kafka</code>) và danh sách đầy đủ thuộc tính <code>spring.kafka.*</code> (<code>auto-offset-reset</code>, <code>acks</code>, serializer…) hãy xác nhận trên Spring Initializr và phụ lục "Common Application Properties" của Boot 4.2: tài liệu Boot nhấn mạnh rằng thuộc tính không chứa loại client (<code>producer</code>, <code>consumer</code>, <code>admin</code>) là thuộc tính chung. Với truyền tuỳ ý, có thể dùng <code>spring.kafka.properties[...]</code>, <code>spring.kafka.producer.properties[...]</code>, <code>spring.kafka.consumer.properties[...]</code>.'),
        h3('Gửi tin'),
        code(J`
public record LoanEvent(String type, String loanId, String memberId, Instant at) { }

@Component
class LoanEventPublisher {
    private final KafkaTemplate<String, LoanEvent> kafka;
    LoanEventPublisher(KafkaTemplate<String, LoanEvent> kafka) { this.kafka = kafka; }

    void publish(LoanEvent event) {
        kafka.send("loan-events", event.memberId(), event)            // key = memberId: mọi sự kiện của một hội viên vào cùng partition → giữ thứ tự
             .whenComplete((result, ex) -> {                           // CompletableFuture<SendResult>
                 if (ex != null) log.error("Gửi sự kiện thất bại {}", event, ex);
                 else log.debug("Đã gửi vào partition {} offset {}", result.getRecordMetadata().partition(), result.getRecordMetadata().offset());
             });
    }
}

@Bean
NewTopic loanEventsTopic() {                                           // tạo topic khi khởi động nếu chưa có
    return TopicBuilder.name("loan-events").partitions(3).replicas(1).build();
}
`),
        warn('<code>kafka.send(...)</code> là <strong>bất đồng bộ</strong>: nó trả về <code>CompletableFuture</code>. Nếu bỏ qua kết quả, lỗi gửi bị nuốt. Luôn xử lý lỗi (hoặc <code>.get(timeout)</code> khi cần đồng bộ). Quan trọng hơn: <strong>gửi tin và ghi database không cùng một giao dịch</strong>: xem outbox ở bài 74.'),
        h3('Nhận tin'),
        code(J`
spring:
  kafka:
    consumer:
      value-deserializer: org.springframework.kafka.support.serializer.JacksonJsonDeserializer      # Jackson 3
      properties:
        spring.json.value.default.type: com.example.notification.LoanEvent
        spring.json.trusted.packages: com.example.notification                                     # CHỈ tin package của bạn
    producer:
      value-serializer: org.springframework.kafka.support.serializer.JacksonJsonSerializer
      properties:
        spring.json.add.type.headers: false                                                         # không nhúng tên class Java vào tin
`, { lang: 'yaml', title: 'JSON với Jackson 3' }),
        code(J`
@Component
class LoanNotificationListener {

    @KafkaListener(topics = "loan-events", groupId = "library-notifications", concurrency = "3")
    void on(LoanEvent event) {                                          // một tin / lần; ném RuntimeException → xử lý lỗi (mục 5)
        notifications.sendFor(event);
    }

    @KafkaListener(topics = "loan-events", groupId = "library-analytics", ackMode = "MANUAL")
    void onManual(LoanEvent event, Acknowledgment ack) {                // tự xác nhận khi xử lý xong
        analytics.record(event);
        ack.acknowledge();
    }
}
`),
        warn('<strong>Chỉ tin package của bạn:</strong> <code>spring.json.trusted.packages</code> hạn chế các lớp Java mà bộ giải mã JSON được phép tạo. Đặt <code>*</code> hoặc để tin mọi lớp có thể dẫn tới lỗ hổng deserialization (bài 36). Tên các lớp serializer JSON theo Jackson 3 là <code>JacksonJsonSerializer</code>/<code>JacksonJsonDeserializer</code> (Spring Kafka 4); các bài viết cũ dùng <code>JsonSerializer</code> (Jackson 2).'),
        ul([
          '<strong>Consumer group:</strong> các consumer cùng <code>group-id</code> <em>chia nhau</em> các partition (mỗi partition một consumer trong nhóm); các group khác nhau <em>mỗi group nhận đủ bản sao</em>. Số consumer hữu ích tối đa trong một group bằng số partition.',
          '<strong><code>concurrency = "3"</code></strong> chạy 3 luồng listener trong cùng ứng dụng, mỗi luồng nhận một số partition.',
          '<strong>Offset</strong>: vị trí đã đọc; mặc định Spring tự commit sau khi listener xử lý xong (<code>AckMode.BATCH</code>); <code>ackMode = "MANUAL"</code> cho kiểm soát chi tiết.',
        ]),

        h('4. RabbitMQ với Spring Boot'),
        code(J`
docker run -d --name rabbit -p 5672:5672 -p 15672:15672 rabbitmq:4-management           # giao diện quản lý: http://localhost:15672 (guest/guest)
`, { lang: 'bash' }),
        note('Ở Spring Boot 4.2 có <strong>ba</strong> starter: <code>spring-boot-starter-rabbitmq</code> (AMQP 0.9.1 cổ điển, bộ tính năng đầy đủ nhất, có Streams: dùng cho <code>RabbitTemplate</code>/<code>@RabbitListener</code> trong bài này), <code>spring-boot-starter-amqp-rabbitmq</code> (RabbitMQ qua AMQP 1.0) và <code>spring-boot-starter-amqp</code> (AMQP 1.0 chung, trung lập với broker). <strong>Lưu ý:</strong> trước đây <code>spring-boot-starter-amqp</code> chính là starter của RabbitMQ; ở bản mới tên đó nghĩa khác, hãy chọn đúng starter.'),
        code(J`
spring:
  rabbitmq:
    host: localhost
    port: 5672
    username: guest
    password: guest                       # chỉ để học; production dùng tài khoản riêng + mật khẩu từ biến môi trường
`, { lang: 'yaml' }),
        code(J`
@Configuration
class RabbitConfig {

    static final String EXCHANGE = "loan.events";
    static final String QUEUE = "notifications.loan";
    static final String DLQ = "notifications.loan.dlq";

    @Bean TopicExchange loanExchange() { return new TopicExchange(EXCHANGE); }

    @Bean Queue notificationQueue() {
        return QueueBuilder.durable(QUEUE)
                .deadLetterExchange("")                         // tin bị từ chối → chuyển sang hàng đợi DLQ
                .deadLetterRoutingKey(DLQ)
                .build();
    }

    @Bean Queue deadLetterQueue() { return QueueBuilder.durable(DLQ).build(); }

    @Bean Binding binding(Queue notificationQueue, TopicExchange loanExchange) {
        return BindingBuilder.bind(notificationQueue).to(loanExchange).with("loan.*");     // nhận loan.created, loan.returned…
    }

    @Bean MessageConverter jsonConverter() { return new JacksonJsonMessageConverter(); }  // JSON bằng Jackson 3 (thay cho SimpleMessageConverter dùng Serializable)
}

@Component
class LoanEventSender {
    private final RabbitTemplate rabbit;
    LoanEventSender(RabbitTemplate rabbit) { this.rabbit = rabbit; }

    void send(LoanEvent event) { rabbit.convertAndSend(RabbitConfig.EXCHANGE, "loan." + event.type(), event); }
}

@Component
class LoanQueueListener {
    @RabbitListener(queues = RabbitConfig.QUEUE)
    void on(LoanEvent event) {                                  // ném exception → tin bị từ chối → DLQ (sau retry nếu bật)
        notifications.sendFor(event);
    }
}
`),
        ul([
          '<strong>Exchange → binding → queue:</strong> bên gửi gửi tới <em>exchange</em> kèm <em>routing key</em>; binding quyết định hàng đợi nào nhận. Ví dụ <code>TopicExchange</code> với mẫu <code>loan.*</code>.',
          'Hàng đợi <strong>durable</strong> + tin <strong>persistent</strong> sống sót khi broker khởi động lại.',
          'Mặc định lỗi trong listener: tin bị từ chối và <em>bỏ đi hoặc chuyển sang dead-letter exchange</em> nếu đã cấu hình; <strong>retry mặc định tắt</strong>. Cấu hình retry cho listener qua thuộc tính <code>spring.rabbitmq.listener.simple.retry.*</code> (kiểm tra tên trong phụ lục) hoặc dùng cơ chế riêng.',
          'Dùng converter JSON (<code>JacksonJsonMessageConverter</code>): mặc định tin Java được serialize bằng cơ chế Java, kém an toàn và khó đọc/tích hợp với hệ khác.',
        ]),

        h('5. Độ tin cậy: at-least-once và consumer idempotent'),
        table(['Ngữ nghĩa', 'Nghĩa', 'Thực tế'], [
          ['<strong>At-most-once</strong>', 'Tối đa một lần: có thể <em>mất</em> tin', 'Ack trước khi xử lý; hiếm khi chấp nhận được'],
          ['<strong>At-least-once</strong>', 'Ít nhất một lần: không mất nhưng có thể <em>trùng</em>', '<strong>Mặc định thực tế</strong> của hầu hết hệ thống'],
          ['<strong>Exactly-once</strong>', 'Đúng một lần', 'Chỉ đạt được trong phạm vi hẹp (ví dụ giao dịch Kafka); ngoài phạm vi đó là <em>at-least-once + xử lý idempotent</em>'],
        ]),
        warn('Hãy giả định <strong>mọi tin có thể đến nhiều lần</strong>: consumer chết giữa chừng sau khi xử lý mà trước khi xác nhận, rebalance, retry của producer… Nếu việc xử lý "gửi email xác nhận" chạy hai lần, người dùng nhận hai email; nếu là "trừ tiền", bạn có sự cố. <strong>Consumer phải idempotent.</strong>'),
        code(J`
-- Flyway: bảng ghi các sự kiện đã xử lý
CREATE TABLE processed_events (
    event_id    UUID PRIMARY KEY,
    consumer    VARCHAR(100) NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`, { lang: 'sql' }),
        code(J`
@KafkaListener(topics = "loan-events", groupId = "library-notifications")
@Transactional
void on(LoanEvent event) {
    // INSERT ... ON CONFLICT DO NOTHING: nếu đã xử lý rồi thì bỏ qua (an toàn cả khi 2 consumer cùng nhận)
    int inserted = jdbc.sql("INSERT INTO processed_events (event_id, consumer) VALUES (:id, 'notifications') ON CONFLICT DO NOTHING")
            .param("id", event.eventId()).update();
    if (inserted == 0) return;                                          // đã xử lý
    notifications.sendFor(event);                                       // tác dụng phụ chỉ chạy một lần (ghi DB cùng transaction)
}
`),
        ul([
          'Mỗi sự kiện mang một <strong>id duy nhất</strong> (<code>eventId</code>) do bên gửi sinh.',
          'Ràng buộc <code>PRIMARY KEY</code> của DB (bài 26, 41) làm lớp bảo vệ cuối cùng chống xử lý trùng.',
          'Với tác dụng phụ ra ngoài (gửi email) mà không thể gộp vào transaction, hãy dùng khoá idempotency của dịch vụ đích (bài 52) hoặc chấp nhận trùng hiếm hoi một cách có ý thức.',
        ]),
        h3('Xử lý lỗi, retry và dead-letter'),
        code(J`
@Bean
DefaultErrorHandler kafkaErrorHandler(KafkaTemplate<Object, Object> template) {
    var recoverer = new DeadLetterPublishingRecoverer(template);                  // mặc định: tin lỗi → topic <tên>-dlt
    var handler = new DefaultErrorHandler(recoverer, new FixedBackOff(1000L, 2L)); // thử lại 2 lần cách nhau 1s, rồi chuyển DLT
    handler.addNotRetryableExceptions(IllegalArgumentException.class);             // lỗi dữ liệu: đừng retry, chuyển DLT ngay
    return handler;                                                                // Boot tự gắn vào container factory mặc định
}
`),
        ul([
          '<strong>Poison message</strong> (tin luôn gây lỗi) nếu cứ retry vô hạn sẽ <em>chặn cả partition</em>. <strong>Dead-letter topic/queue</strong> chuyển nó sang chỗ khác để điều tra mà luồng chính vẫn chạy.',
          'Mặc định của <code>DefaultErrorHandler</code>: thử lại 9 lần không chờ rồi chỉ ghi log; một số lỗi không thử lại (giải mã/chuyển đổi JSON hỏng). Chỉ <code>RuntimeException</code> được xử lý; một <code>Error</code> làm chết consumer.',
          '<strong>Non-blocking retry</strong> với <code>@RetryableTopic</code> + <code>@DltHandler</code>: tin lỗi được đẩy sang các topic retry (có backoff) để không chặn luồng chính; tin hết lượt vào DLT, nơi <code>@DltHandler</code> xử lý (ghi log, cảnh báo, lưu lại).',
          '<strong>Theo dõi DLQ:</strong> cảnh báo khi DLQ có tin: đó là việc phải làm bằng tay hoặc phát lại sau khi sửa lỗi.',
        ]),

        h('6. Kiểm thử'),
        code(J`
@TestConfiguration(proxyBeanMethods = false)
class KafkaTestConfig {
    @Bean
    @ServiceConnection                                          // Boot nối spring.kafka.bootstrap-servers vào container
    ConfluentKafkaContainer kafka() { return new ConfluentKafkaContainer("confluentinc/cp-kafka:7.8.0"); }       // tag: dùng bản bạn đã kiểm tra
}

@SpringBootTest
@Import(KafkaTestConfig.class)
class LoanEventsIT {

    @Autowired LoanEventPublisher publisher;
    @Autowired NotificationRecorder recorder;                    // test double ghi lại lời gọi

    @Test
    void consumerProcessesEventExactlyOnceEvenWhenDuplicated() {
        var event = new LoanEvent(UUID.randomUUID(), "created", "L1", "M1", Instant.now());
        publisher.publish(event);
        publisher.publish(event);                                // giả lập tin trùng

        await().atMost(Duration.ofSeconds(10)).untilAsserted(() ->
                assertThat(recorder.sentFor("L1")).hasSize(1));     // Awaitility: chờ bất đồng bộ, KHÔNG dùng Thread.sleep
    }
}
`),
        ul([
          'Container Kafka/RabbitMQ qua Testcontainers (<code>org.testcontainers.kafka.*</code>, <code>org.testcontainers.rabbitmq.RabbitMQContainer</code> ở Testcontainers 2.x) kết hợp <code>@ServiceConnection</code>; hoặc <code>@EmbeddedKafka</code> của <code>spring-kafka-test</code> cho test nhanh hơn.',
          'Luôn dùng <strong>Awaitility</strong> (hoặc cơ chế đồng bộ tương đương) cho test bất đồng bộ; <code>Thread.sleep</code> làm test chậm và mong manh (bài 28).',
          'Kiểm thử các tình huống: tin trùng, tin hỏng (vào DLT), consumer ném lỗi tạm thời rồi thành công.',
          'Khai báo container dạng <code>@Bean</code> trong <code>@TestConfiguration(proxyBeanMethods = false)</code> (như bài 46) để dùng chung và để Spring quản lý vòng đời.',
        ]),
      ],
      summary: [
        'Messaging tách rời và chịu lỗi nhưng đổi lại nhất quán cuối cùng, khó debug và phải xử lý tin trùng.',
        'Kafka = log phân tán có thể đọc lại, thứ tự theo partition/key; RabbitMQ = hàng đợi với định tuyến phong phú.',
        'Spring Boot 4: <code>KafkaTemplate</code>/<code>@KafkaListener</code>; <code>RabbitTemplate</code>/<code>@RabbitListener</code> với <code>spring-boot-starter-rabbitmq</code>; JSON bằng <code>JacksonJson…</code> (Jackson 3); chỉ tin package của bạn.',
        'Giả định at-least-once: consumer phải idempotent (id sự kiện + ràng buộc DB); lỗi → retry có giới hạn → dead-letter.',
        'Kiểm thử bằng Testcontainers + Awaitility; test tin trùng và tin lỗi.',
      ],
      exercises: [
        { title: 'Publish / consume cơ bản', desc: 'Chạy Kafka bằng Docker, tạo topic <code>loan-events</code> (3 partition), gửi <code>LoanEvent</code> khi tạo khoản mượn (sau commit) và một listener ghi log. Dùng key là <code>memberId</code> và quan sát các sự kiện của một hội viên vào cùng partition.', hint: 'Log <code>result.getRecordMetadata().partition()</code>.' },
        { title: 'Consumer idempotent', desc: 'Cài bảng <code>processed_events</code> và listener như trên. Gửi cùng một sự kiện hai lần và chứng minh việc xử lý chỉ xảy ra một lần. Thử cả khi giết ứng dụng giữa chừng.', hint: 'Dùng <code>ON CONFLICT DO NOTHING</code> và kiểm tra số dòng được chèn.' },
        { title: 'Poison message và DLT', desc: 'Cấu hình <code>DefaultErrorHandler</code> với <code>FixedBackOff(500, 2)</code> + <code>DeadLetterPublishingRecoverer</code>. Gửi một tin luôn gây exception và xác nhận nó xuất hiện ở topic <code>loan-events-dlt</code> sau 3 lần thử, trong khi các tin tiếp theo vẫn được xử lý.', hint: 'Dùng công cụ <code>kafka-console-consumer</code> trong container để đọc DLT.' },
        { title: 'Cùng việc bằng RabbitMQ', desc: 'Dựng exchange/queue/DLQ như trên, gửi và nhận <code>LoanEvent</code> bằng JSON. Làm một listener ném lỗi và quan sát tin chuyển vào DLQ trong giao diện quản lý (cổng 15672). So sánh trải nghiệm với Kafka.', hint: 'Thêm cấu hình retry cho listener nếu muốn thử lại trước khi vào DLQ.' },
      ],
      quiz: [
        { q: 'Vì sao consumer phải được thiết kế idempotent?', options: ['Để chạy nhanh hơn', 'Vì tin có thể được giao nhiều lần (at-least-once): crash trước khi ack, rebalance, retry', 'Vì Kafka cấm tin trùng', 'Để tiết kiệm bộ nhớ'], answer: 1, explain: 'Xử lý trùng phải vô hại; thường dùng id sự kiện và ràng buộc duy nhất.' },
        { q: 'Dùng key = <code>memberId</code> khi gửi vào Kafka để làm gì?', options: ['Mã hoá tin', 'Các sự kiện cùng key vào cùng partition nên giữ được thứ tự cho hội viên đó', 'Tăng thông lượng gấp đôi', 'Tự tạo topic'], answer: 1, explain: 'Thứ tự chỉ được đảm bảo trong một partition.' },
        { q: 'Dead-letter queue/topic dùng để làm gì?', options: ['Lưu trữ vĩnh viễn mọi tin', 'Chuyển các tin xử lý lỗi sang chỗ khác để điều tra mà không chặn luồng chính', 'Tăng tốc consumer', 'Mã hoá tin'], answer: 1, explain: 'Poison message nếu retry vô hạn sẽ chặn partition/hàng đợi.' },
        { q: 'Vì sao đặt <code>spring.json.trusted.packages=*</code> là nguy hiểm?', options: ['Chậm', 'Cho phép giải mã thành bất kỳ lớp Java nào: nguy cơ lỗ hổng deserialization', 'Gây lỗi biên dịch', 'Không có tác dụng'], answer: 1, explain: 'Chỉ tin package của chính bạn.' },
      ],
    },

    /* ───────────────────────── BÀI 56 ───────────────────────── */
    56: {
      time: '130 phút', level: 'Nâng cao',
      goals: [
        'Hiểu khi nào chọn gRPC hoặc GraphQL thay cho REST',
        'Dựng dịch vụ gRPC trong Spring Boot (proto → code sinh ra → @GrpcService), gọi bằng client/grpcurl',
        'Dựng API GraphQL: schema, @QueryMapping/@MutationMapping/@SchemaMapping, @BatchMapping chống N+1, phân trang',
        'Nắm các lưu ý bảo mật và kiểm thử của cả hai',
      ],
      blocks: [
        h('1. REST, gRPC, GraphQL: chọn gì?'),
        table(['', 'REST/JSON', 'gRPC', 'GraphQL'], [
          ['Hợp đồng', 'OpenAPI (tuỳ chọn)', '<strong>.proto</strong> bắt buộc, sinh code cả hai phía', '<strong>Schema</strong> có kiểu mạnh'],
          ['Định dạng', 'JSON văn bản', 'Protobuf nhị phân (nhỏ, nhanh)', 'JSON, client chọn trường cần'],
          ['Giao thức', 'HTTP/1.1 hoặc 2', 'HTTP/2 (stream hai chiều)', 'HTTP (thường một endpoint <code>POST /graphql</code>)'],
          ['Streaming', 'Hạn chế (SSE)', '<strong>Mạnh</strong>: server/client/hai chiều', 'Subscription (WebSocket/SSE)'],
          ['Trình duyệt', 'Trực tiếp', 'Cần gRPC-Web / proxy', 'Trực tiếp'],
          ['Hợp với', 'API công khai, đơn giản, cache HTTP', '<strong>Dịch vụ ↔ dịch vụ</strong> nội bộ, hiệu năng cao, đa ngôn ngữ', '<strong>Client đa dạng</strong> (web, mobile) cần dữ liệu linh hoạt, tránh over/under-fetching'],
          ['Cạm bẫy', 'Nhiều endpoint, over/under-fetching', 'Khó thử bằng tay, khó qua proxy cũ', 'N+1, truy vấn quá sâu, cache HTTP khó, phân quyền theo trường'],
        ]),
        tip('<strong>REST vẫn là mặc định tốt cho API công khai.</strong> Chọn gRPC khi có nhiều dịch vụ nội bộ giao tiếp thường xuyên với yêu cầu hiệu năng/streaming/hợp đồng chặt. Chọn GraphQL khi nhiều loại client cần các "lát cắt" dữ liệu khác nhau. Đừng chọn chỉ vì mới.'),

        h('2. gRPC'),
        p('gRPC xây trên <strong>Protocol Buffers</strong>: bạn viết hợp đồng trong file <code>.proto</code>, công cụ sinh code Java cho cả server lẫn client. Spring Boot hỗ trợ gRPC (module <code>spring-boot-grpc-server</code> và starter) từ Boot 4.1 dựa trên dự án Spring gRPC.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-grpc-server</artifactId>
</dependency>

<build>
  <plugins>
    <plugin>
      <groupId>io.github.ascopes</groupId>
      <artifactId>protobuf-maven-plugin</artifactId>             <!-- Boot quản lý phiên bản; sinh code từ src/main/proto -->
    </plugin>
    <plugin>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-maven-plugin</artifactId>
    </plugin>
  </plugins>
</build>
`, { lang: 'xml' }),
        code(J`
// src/main/proto/library.proto
syntax = "proto3";

option java_package = "com.example.library.grpc.proto";
option java_multiple_files = true;

service ItemLookup {
    rpc GetItem (GetItemRequest) returns (ItemReply) {}
    rpc StreamOverdue (OverdueRequest) returns (stream OverdueLoan) {}        // server streaming
}

message GetItemRequest { string id = 1; }

message ItemReply {
    string id = 1;
    string title = 2;
    repeated string authors = 3;
    bool available = 4;
}

message OverdueRequest { int32 min_days = 1; }
message OverdueLoan { string loan_id = 1; string member = 2; int32 days_late = 3; }
`, { lang: 'text', title: 'library.proto' }),
        code(J`
@GrpcService
class ItemLookupService extends ItemLookupGrpc.ItemLookupImplBase {

    private final ItemService items;
    ItemLookupService(ItemService items) { this.items = items; }

    @Override
    public void getItem(GetItemRequest request, StreamObserver<ItemReply> responseObserver) {
        try {
            ItemResponse item = items.get(request.getId());
            responseObserver.onNext(ItemReply.newBuilder()
                    .setId(item.id()).setTitle(item.title()).addAllAuthors(item.authors()).setAvailable(item.available()).build());
            responseObserver.onCompleted();
        } catch (ItemNotFoundException ex) {
            responseObserver.onError(Status.NOT_FOUND.withDescription(ex.getMessage()).asRuntimeException());   // mã trạng thái gRPC, không phải HTTP
        }
    }

    @Override
    public void streamOverdue(OverdueRequest request, StreamObserver<OverdueLoan> responseObserver) {
        reports.overdue(request.getMinDays()).forEach(row -> responseObserver.onNext(
                OverdueLoan.newBuilder().setLoanId(row.loanId()).setMember(row.member()).setDaysLate(row.daysLate()).build()));
        responseObserver.onCompleted();
    }
}
`, { title: 'Cài đặt dịch vụ' }),
        ul([
          'Máy chủ gRPC mặc định nghe cổng <strong>9090</strong> (Netty). <code>@GrpcService</code> đăng ký bean <code>BindableService</code> (mọi lớp <code>…ImplBase</code> sinh ra đều là <code>BindableService</code>).',
          'Thử không cần viết client: <code>grpcurl -d \'{"id":"…"}\' -plaintext localhost:9090 ItemLookup.GetItem</code>.',
          '<strong>Mã trạng thái gRPC</strong> (<code>NOT_FOUND</code>, <code>INVALID_ARGUMENT</code>, <code>UNAUTHENTICATED</code>, <code>PERMISSION_DENIED</code>, <code>UNAVAILABLE</code>, <code>DEADLINE_EXCEEDED</code>…) thay cho mã HTTP; ánh xạ lỗi nghiệp vụ sang đó (có thể đăng ký bean <code>GrpcExceptionHandler</code>).',
          '<strong>Deadline</strong> là khái niệm trung tâm: client đặt thời hạn, nó <em>lan truyền</em> qua chuỗi dịch vụ, và dịch vụ nên dừng khi quá hạn (cùng ý tưởng timeout/deadline tổng ở bài 52).',
          '<strong>Tương thích proto:</strong> chỉ thêm field mới với <em>số hiệu mới</em>; không bao giờ đổi số hiệu hoặc kiểu field đã dùng; field bị xoá thì <code>reserved</code>. Đó là quy tắc "chỉ thêm" của bài 35 áp dụng cho nhị phân.',
        ]),
        h3('Client'),
        code(J`
spring:
  grpc:
    client:
      channel:
        library:
          target: static://localhost:9090                  # tên thuộc tính (channel) nên đối chiếu tài liệu Spring gRPC
`, { lang: 'yaml' }),
        code(J`
@SpringBootApplication(proxyBeanMethods = false)
@ImportGrpcClients(target = "library", types = ItemLookupGrpc.ItemLookupBlockingStub.class)       // đăng ký stub làm bean
class ReportingApplication { … }

@Service
class ItemCatalog {
    private final ItemLookupGrpc.ItemLookupBlockingStub stub;
    ItemCatalog(ItemLookupGrpc.ItemLookupBlockingStub stub) { this.stub = stub; }

    ItemReply find(String id) {
        return stub.withDeadlineAfter(2, TimeUnit.SECONDS)         // LUÔN đặt deadline
                   .getItem(GetItemRequest.newBuilder().setId(id).build());
    }
}
`),
        note('Tài liệu Spring gRPC hiện tại mô tả server ở Boot 4.2 (Spring gRPC 1.1.x); các thuộc tính client (<code>spring.grpc.client.channel.&lt;tên&gt;.*</code>), annotation <code>@ImportGrpcClients</code>, cấu hình bảo mật (<code>GrpcSecurity</code>, <code>@GlobalServerInterceptor</code>) và kiểm thử (<code>@AutoConfigureTestGrpcTransport</code>) nên được đối chiếu trực tiếp với trang "gRPC" của Boot và tài liệu Spring gRPC, vì dự án còn mới và đang thay đổi.'),
        ul([
          '<strong>Bảo mật:</strong> bật TLS (mTLS giữa các dịch vụ) qua SSL bundle; xác thực bằng interceptor (token trong metadata, JWT) hoặc <code>GrpcSecurity</code> của Spring Security; trên máy chủ servlet có thể dùng <code>SecurityFilterChain</code> thường (và tắt CSRF cho gRPC).',
          '<strong>Interceptor</strong> (<code>ServerInterceptor</code>) cho logging, đo đạc, xác thực, ánh xạ lỗi; đăng ký toàn cục bằng bean + <code>@GlobalServerInterceptor</code>.',
          'Đặt <code>.proto</code> trong <strong>một module/repo chung</strong> mà cả server và client phụ thuộc: một nguồn sự thật cho hợp đồng.',
        ]),

        h('3. GraphQL'),
        p('GraphQL cho <strong>client quyết định cần trường nào</strong>, trong một lời gọi, từ một đồ thị dữ liệu. Server công bố một <em>schema</em> có kiểu; client gửi <em>truy vấn</em> mô tả chính xác hình dạng dữ liệu muốn nhận.'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-graphql</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-webmvc</artifactId>           <!-- transport HTTP cho GraphQL: endpoint POST /graphql -->
</dependency>
`, { lang: 'xml' }),
        code(J`
# src/main/resources/graphql/library.graphqls
type Query {
    itemById(id: ID!): Item
    items(first: Int, after: String): ItemConnection          # phân trang kiểu Connection; các kiểu ItemConnection/ItemEdge/PageInfo được Spring sinh tự động
}

type Mutation {
    addItem(input: AddItemInput!): Item!
}

type Item {
    id: ID!
    title: String!
    available: Boolean!
    authors: [Author!]!
}

type Author { id: ID!  name: String! }

input AddItemInput { title: String!  authorIds: [ID!]!  loanDays: Int }
`, { lang: 'text', title: 'Schema' }),
        code(J`
@Controller
class ItemGraphQlController {

    private final ItemService items;
    private final AuthorService authors;

    ItemGraphQlController(ItemService items, AuthorService authors) { this.items = items; this.authors = authors; }

    @QueryMapping                                                       // trường Query.itemById (tên theo method)
    ItemResponse itemById(@Argument String id) { return items.get(id); }

    @QueryMapping
    Window<ItemResponse> items(ScrollSubrange subrange) {               // phân trang Connection tự động từ Window của Spring Data
        ScrollPosition position = subrange.position().orElse(ScrollPosition.offset());
        return items.scroll(position, subrange.count().orElse(20));
    }

    @MutationMapping
    ItemResponse addItem(@Argument @Valid AddItemInput input) { return items.create(input); }

    // Giải quyết trường "authors" của kiểu Item. GỌI NHIỀU LẦN (mỗi Item một lần) → N+1!
    // @SchemaMapping(typeName = "Item", field = "authors")
    // List<Author> authors(ItemResponse item) { return authors.forItem(item.id()); }

    @BatchMapping                                                       // gom nhiều Item thành MỘT lời gọi: giải quyết N+1
    Map<ItemResponse, List<Author>> authors(List<ItemResponse> items) {
        return authorService.forItems(items);                          // một truy vấn "WHERE item_id IN (...)" (bài 40)
    }
}
`, { title: 'Controller GraphQL' }),
        code(J`
# Client gọi
query {
  itemById(id: "b001") {
    title
    authors { name }          # chỉ lấy đúng những gì cần
  }
}
`, { lang: 'text', title: 'Truy vấn' }),
        ul([
          'Schema nằm ở <code>src/main/resources/graphql/*.graphqls</code>; endpoint mặc định <code>POST /graphql</code> (<code>spring.graphql.http.path</code> đổi được). Giao diện thử <strong>GraphiQL</strong> tắt mặc định, bật bằng <code>spring.graphql.graphiql.enabled=true</code> (chỉ môi trường phát triển).',
          '<code>@QueryMapping</code>, <code>@MutationMapping</code> là dạng rút gọn của <code>@SchemaMapping</code>; <code>@Argument</code> ánh xạ đối số (cần <code>-parameters</code>, Maven parent của Boot đã bật); hỗ trợ <code>@Valid</code>.',
          '<strong>Tính bắt buộc/giá trị mặc định</strong> của đối số được xác định bởi <em>schema</em> (<code>ID!</code>, <code>= "x"</code>), không phải bởi Java.',
          'Lỗi: <code>@GraphQlExceptionHandler</code> (trong <code>@ControllerAdvice</code>) chuyển exception thành <code>GraphQLError</code> với <code>ErrorType</code> (<code>NOT_FOUND</code>, <code>FORBIDDEN</code>…): lưu ý GraphQL <strong>trả HTTP 200</strong> kèm mảng <code>errors</code> trong body.',
        ]),
        warn('<strong>N+1 là cạm bẫy số một của GraphQL</strong>: client yêu cầu <code>items { authors }</code> thì resolver của <code>authors</code> chạy cho <em>từng</em> item. Luôn dùng <code>@BatchMapping</code> (hoặc DataLoader) cho các trường quan hệ, và dùng test đếm truy vấn (bài 46).'),
        h3('Bảo mật và giới hạn'),
        ul([
          '<strong>Một endpoint</strong> nên không phân quyền được từng thao tác bằng đường dẫn: bảo vệ <code>/graphql</code> bằng Spring Security, và đặt <code>@PreAuthorize</code> trên các method <strong>service</strong> (security context được truyền tới data fetcher). Có thể nhận <code>Principal</code>/<code>@AuthenticationPrincipal</code> làm tham số controller.',
          '<strong>Giới hạn độ sâu/độ phức tạp</strong> của truy vấn để chống truy vấn lồng nhau khổng lồ làm sập server (cấu hình bằng instrumentation của GraphQL Java: đối chiếu tài liệu); đặt giới hạn kích thước trang.',
          '<strong>Tắt introspection</strong> ở production nếu API không công khai (<code>spring.graphql.schema.introspection.enabled=false</code>) và tắt GraphiQL.',
          'Cache HTTP khó vì thường là POST tới một URL: bù bằng cache ở tầng dữ liệu (bài 44).',
          'Phân quyền <em>theo trường</em> dễ bị bỏ sót: mỗi trường nhạy cảm cần được kiểm tra (ví dụ trường <code>email</code> của hội viên chỉ cho thủ thư).',
        ]),
        h3('Kiểm thử'),
        code(J`
@GraphQlTest(ItemGraphQlController.class)                               // slice test: chỉ controller GraphQL, không có transport
class ItemGraphQlControllerTest {

    @Autowired GraphQlTester graphQlTester;
    @MockitoBean ItemService items;

    @Test
    void returnsItemTitle() {
        given(items.get("b001")).willReturn(new ItemResponse("b001", "Clean Code", List.of("Robert Martin"), true));

        graphQlTester.document("{ itemById(id: \"b001\") { title } }")
                .execute()
                .path("itemById.title").entity(String.class).isEqualTo("Clean Code");
    }
}
`),
        note('Cần <code>spring-graphql-test</code> (và <code>spring-boot-graphql-test</code> cho <code>@GraphQlTest</code> theo quy ước module hoá của Boot 4: package <code>org.springframework.boot.graphql.test.autoconfigure</code>). Spring GraphQL 2.x đi cùng Boot 4; hãy đối chiếu phiên bản tài liệu bạn đọc với phiên bản dự án.'),
      ],
      summary: [
        'REST mặc định cho API công khai; gRPC cho dịch vụ nội bộ cần hiệu năng/streaming/hợp đồng chặt; GraphQL khi client cần dữ liệu linh hoạt.',
        'gRPC: <code>.proto</code> → code sinh ra → <code>@GrpcService</code> (cổng 9090); mã trạng thái gRPC, deadline, tương thích proto; client với deadline.',
        'GraphQL: schema + <code>@QueryMapping</code>/<code>@MutationMapping</code>/<code>@SchemaMapping</code>; <code>@BatchMapping</code> chống N+1; phân trang Connection với <code>Window</code>.',
        'Bảo mật: TLS/mTLS và interceptor cho gRPC; <code>@PreAuthorize</code> ở service, giới hạn độ sâu, tắt introspection/GraphiQL ở production cho GraphQL.',
      ],
      exercises: [
        { title: 'Dịch vụ gRPC tra cứu tài liệu', desc: 'Viết <code>library.proto</code> với <code>GetItem</code> và <code>StreamOverdue</code>, cấu hình plugin protobuf, cài <code>@GrpcService</code> và thử bằng <code>grpcurl</code> (cả unary lẫn streaming). Trả <code>NOT_FOUND</code> khi id không tồn tại.', hint: 'Dùng <code>grpcurl -plaintext localhost:9090 list</code> khi bật reflection để thấy các dịch vụ.' },
        { title: 'Deadline', desc: 'Cho một method gRPC ngủ 3 giây, gọi từ client với <code>withDeadlineAfter(1, SECONDS)</code> và quan sát <code>DEADLINE_EXCEEDED</code>. Viết code để dịch vụ kiểm tra <code>Context.current().isCancelled()</code> và dừng sớm.', hint: 'Deadline lan truyền: dịch vụ nên tôn trọng nó để không lãng phí tài nguyên.' },
        { title: 'API GraphQL cho Thư viện', desc: 'Dựng schema <code>Item</code>/<code>Author</code>, query <code>itemById</code> và <code>items</code> (Connection), mutation <code>addItem</code>. Bật GraphiQL ở profile dev và thử các truy vấn lồng nhau.', hint: 'Thêm <code>spring-boot-devtools</code> hoặc đặt <code>spring.graphql.graphiql.enabled=true</code>.' },
        { title: 'Săn N+1 trong GraphQL', desc: 'Cài trường <code>authors</code> bằng <code>@SchemaMapping</code> và truy vấn 30 item kèm tác giả: đếm câu SQL. Chuyển sang <code>@BatchMapping</code> và đếm lại; viết test đếm truy vấn (bài 46) để chặn tái phạm.', hint: 'Trước: 1 + 30 truy vấn; sau: 2.' },
      ],
      quiz: [
        { q: 'Khi nào gRPC hợp lý hơn REST?', options: ['API công khai cho mọi trình duyệt', 'Giao tiếp nội bộ giữa các dịch vụ cần hiệu năng, streaming và hợp đồng chặt', 'Khi cần cache HTTP đơn giản', 'Khi chỉ có một client'], answer: 1, explain: 'Protobuf nhị phân, HTTP/2 và code sinh ra phù hợp dịch vụ ↔ dịch vụ.' },
        { q: 'Vấn đề kinh điển của GraphQL và cách giải quyết trong Spring?', options: ['CORS; dùng @CrossOrigin', 'N+1 khi giải quyết trường quan hệ; dùng @BatchMapping', 'Lỗi 404; dùng @ResponseStatus', 'Timeout; dùng @Retryable'], answer: 1, explain: '@BatchMapping gom nhiều lần giải quyết thành một lời gọi.' },
        { q: 'Quy tắc tương thích khi sửa file .proto?', options: ['Tự do đổi số hiệu field', 'Chỉ thêm field với số hiệu mới; không đổi số hiệu/kiểu field đã dùng; xoá thì dùng reserved', 'Phải đổi tên service mỗi lần', 'Không được thêm field'], answer: 1, explain: 'Số hiệu field là hợp đồng nhị phân.' },
        { q: 'Vì sao tắt introspection và GraphiQL ở production (với API không công khai)?', options: ['Chạy nhanh hơn', 'Tránh lộ toàn bộ schema cho kẻ tấn công thăm dò', 'Bắt buộc theo spec', 'Để bật cache'], answer: 1, explain: 'Giảm bề mặt tấn công.' },
      ],
    },

  });
})();
