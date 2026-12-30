package demo;

@SpringBootApplication
class App {
    @Value("${spring.cloud.consul.host:localhost}") String host;
    @Scheduled(fixedDelayString = "${app.job.delay}") void run() {}
    @ConditionalOnProperty(prefix = "app.es", name = {"enabled", "host"})
    @Profile("dev")
    void setup() {
        env.getProperty("app.es.host");
        System.getenv("ES_URI");
    }

    @ConfigurationProperties(prefix = "app.es")
    record Settings(String host, boolean enabled) {}
}
