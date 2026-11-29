title: AI Starter Pack — supplementary topics
version: v1.0
updated: 2026-11-29
provenance: ai-generated

<!--
  AI-GENERATED SUPPLEMENT. Not your notes. These topics fill skill-tree branches your
  revision document doesn't cover yet (GC depth, Kafka, Microservices, DB, Caching,
  System Design, Observability). Every section is badged AI GENERATED in the UI and the
  whole pack can be hidden in Settings → Content. When your own document covers a topic
  with the same id, your version wins automatically.
-->

# Garbage Collection
id: jvm-gc | category: JVM | parent: jvm-internals | difficulty: Advanced | importance: 5

Garbage collection automatically reclaims heap objects that are no longer reachable. Modern collectors are generational: most objects die young, so the young generation is collected often and cheaply.

## Main Points
- **Reachability** — anything not reachable from GC roots is garbage.
- **Generational hypothesis** — most objects die young.
- **Young gen** — Eden + two survivor spaces; minor GCs copy live objects.
- **Promotion** — objects surviving enough collections (tenuring threshold) move to old gen.
- **Stop-the-world (STW)** — pauses application threads; collectors aim to minimize them.
- **G1** — default since Java 9; region-based, targets a pause goal (-XX:MaxGCPauseMillis).
- **ZGC** — concurrent, sub-millisecond pauses, generational since Java 21.

## Interview Answer
### 30 sec
The GC traces live objects from GC roots and reclaims the rest. Because most objects die young, the heap is generational: new objects go to Eden, minor GCs copy survivors between survivor spaces and promote long-lived ones to the old generation. G1, the default, splits the heap into regions and collects the ones with the most garbage first to meet a pause-time target, while ZGC does almost everything concurrently for sub-millisecond pauses.

## Keywords
- **Eden**: Region where new objects are allocated.
- **Survivor spaces**: S0/S1 — objects surviving a minor GC are copied here.
- **Tenuring threshold**: Number of minor GCs survived before promotion to old gen.
- **STW**: Stop-the-world pause where all application threads halt.
- **G1**: Garbage-First, region-based collector with pause-time goals.
- **ZGC**: Low-latency concurrent collector with colored pointers / load barriers.

## Flowchart: Object lifecycle in a generational heap
- new Object() → Eden
- Eden full? -> YES: Minor GC | NO: Keep allocating
- Object reachable? -> NO: Reclaimed | YES: Copy to survivor (age++)
- Age ≥ tenuring threshold? -> YES: Promote to Old Gen | NO: Stay in survivor
- Old gen pressure → mixed / major collection

## Interview Questions
### [debugging, Hard] Your service has periodic latency spikes of 1–2 seconds. You suspect GC. How do you confirm and fix it?
Enable GC logging (-Xlog:gc*) and correlate pause times with the latency spikes. Look at pause type and cause: full GCs, humongous allocations in G1, promotion failures, or a heap too small for the live set. Fixes include right-sizing the heap, reducing allocation rate, tuning MaxGCPauseMillis, avoiding huge temporary objects, or switching to ZGC for latency-sensitive services.
Key points:
- enable GC logs
- correlate pauses with latency spikes
- check for full GC
- humongous allocations in G1
- heap sizing vs live set
- reduce allocation rate
- consider ZGC
Keywords: Xlog:gc, full GC, humongous, MaxGCPauseMillis, ZGC, allocation rate

## Flashcards
- Default GC since Java 9? :: G1.
- Generational hypothesis? :: Most objects die young.

## Related
- jvm-internals

# Kafka Fundamentals
id: kafka | category: Kafka | difficulty: Advanced | importance: 5 | critical: yes

Kafka is a distributed, partitioned, replicated commit log. Producers append records to topic partitions; consumer groups read them in order per partition, tracking progress with offsets.

## Main Points
- **Topic & partitions** — a topic is split into ordered, append-only partitions.
- **Ordering** — guaranteed only within a partition; same key → same partition.
- **Consumer groups** — each partition is consumed by exactly one consumer in a group.
- **Offsets** — consumers commit their position; at-least-once is the default semantic.
- **Replication** — leader + followers; ISR = in-sync replicas.
- **Durability** — acks=all + min.insync.replicas ≥ 2 + idempotent producer.
- **Rebalancing** — partitions are reassigned when consumers join/leave.
- **Exactly-once** — idempotent producer + transactions (read-process-write).

## Interview Answer
### 30 sec
Kafka is a distributed commit log. Topics are split into partitions, which are ordered append-only logs replicated across brokers. Producers choose the partition, usually by key, so ordering is guaranteed per key. Consumers in a group split the partitions between them and commit offsets to track progress, which gives at-least-once delivery by default; with idempotent producers and transactions you can get exactly-once processing within Kafka.

## Keywords
- **Partition**: Ordered, immutable sequence of records; unit of parallelism and ordering.
- **Offset**: Position of a record within a partition.
- **Consumer group**: Set of consumers sharing a group.id that divide partitions among themselves.
- **ISR**: In-sync replicas — followers caught up with the leader.
- **acks=all**: Producer waits for all in-sync replicas to acknowledge.
- **Consumer lag**: Difference between the latest offset and the group's committed offset.
- **DLQ**: Dead letter queue/topic for records that repeatedly fail processing.
- **Rebalance**: Reassignment of partitions among group members.

## Flowchart: Message with a key
- producer.send(key, value)
- partition = hash(key) % numPartitions
- Leader broker appends to log
- acks=all? -> YES: Wait for ISR replication | NO: Ack sooner (risk of loss)
- Consumer in group polls partition
- Process record
- Commit offset

## Interview Questions
### [deep-dive, Hard] Explain how Kafka guarantees ordering.
Kafka only guarantees order within a partition. Producers send records with the same key to the same partition, and a partition is consumed by a single consumer in the group, so per-key order holds. To keep it under retries, enable the idempotent producer (or limit max.in.flight.requests.per.connection). Ordering can break if you change the partition count, or if the consumer processes records from a partition concurrently.
Key points:
- order only within a partition
- same key goes to the same partition
- one consumer per partition in a group
- idempotent producer preserves order under retries
- changing partition count breaks key mapping
- concurrent processing in the consumer breaks order
Keywords: partition, producer key, idempotent producer, max.in.flight, consumer concurrency
Follow-ups:
- What happens when a partition leader fails?

## Production Scenarios
### Consumer lag keeps growing
difficulty: Hard | category: Kafka | xp: 150
Consumer lag on the order-events topic has grown from near zero to 2 million records over an hour. Producers look normal. Downstream reports are delayed.
Question: How do you investigate and fix it?
Thought process:
1. Check lag per partition — all partitions, or a few hot ones?
2. Hot partitions → skewed keys; uniform lag → consumers too slow
3. Check processing time per record and downstream (DB/API) latency
4. Look for rebalance storms (max.poll.interval.ms exceeded, long GC)
5. Check for a poison message being retried forever
6. Scale consumers up to the partition count; add partitions only with care (key mapping changes)
7. Batch downstream writes; move failures to a DLQ
Concepts: consumer lag, rebalance, max.poll.interval.ms, hot partition, DLQ, back-pressure

## Flashcards
- Kafka ordering scope? :: Per partition only.
- Max useful consumers in a group? :: Number of partitions — extras sit idle.

## Related
- microservices-saga

# Microservices & Sagas
id: microservices-saga | category: Microservices | difficulty: Advanced | importance: 5 | critical: yes

In microservices each service owns its data, so a business transaction spanning services can't use a single ACID transaction. Sagas coordinate a sequence of local transactions with compensating actions, relying on reliable messaging, idempotency and resilience patterns.

## Main Points
- **Database per service** — no distributed ACID; consistency is eventual.
- **Saga** — sequence of local transactions; on failure run compensating actions.
- **Orchestration vs choreography** — central coordinator vs services reacting to events.
- **Transactional outbox** — write the event in the same DB transaction, publish asynchronously.
- **Idempotency** — every consumer and API must tolerate duplicates (idempotency keys).
- **Retries with backoff + jitter** — for transient failures only.
- **Circuit breaker** — stop calling a failing dependency, fail fast, recover gradually.
- **2PC** — avoided: blocking, coordinator is a single point of failure, poor availability.

## Interview Answer
### 30 sec
Since each microservice owns its database, I handle cross-service transactions with sagas: a chain of local transactions where each step publishes an event, and failures trigger compensating actions to undo earlier steps. I publish events with the transactional outbox pattern so the DB write and the event can't diverge, make every consumer idempotent because messages can be redelivered, and protect calls with timeouts, retries with exponential backoff and circuit breakers.

## Keywords
- **Saga**: Long-running business transaction made of local transactions plus compensations.
- **Compensating action**: Semantic undo of a completed step, e.g. release reserved inventory.
- **Outbox pattern**: Persist events in an outbox table in the same transaction; a relay publishes them.
- **Idempotency key**: Client-supplied unique key so retries don't apply an operation twice.
- **Circuit breaker**: Closed → Open (fail fast) → Half-open (probe) state machine around remote calls.
- **Eventual consistency**: Replicas/services converge over time rather than instantly.
- **Exponential backoff**: Retry delays that grow (with jitter) to avoid thundering herds.
- **Dead letter queue**: Destination for messages that fail after max retries.

## Flowchart: Order saga (orchestrated)
- Create order (PENDING)
- Reserve inventory
- Reserved? -> NO: Cancel order | YES: Charge payment
- Payment OK? -> YES: Confirm order | NO: Release inventory → Cancel order

## Interview Questions
### [system-design, Hard] Orchestration or choreography for a saga — how do you choose?
Choreography — services reacting to each other's events — is simple for 2–3 steps and keeps services decoupled, but the flow becomes hard to see and debug as it grows, and cyclic dependencies creep in. Orchestration uses a central saga coordinator that tells each service what to do and tracks state, which makes complex flows, timeouts and compensations explicit and observable, at the cost of a coordinating component. I'd pick choreography for small flows and orchestration for complex, business-critical ones like order fulfillment.
Key points:
- choreography services react to events
- choreography good for small flows
- hard to trace as it grows
- orchestration central coordinator tracks state
- explicit timeouts and compensations
- orchestration for complex critical flows
Keywords: orchestration, choreography, saga coordinator, compensation, coupling

### [conceptual, Medium] What is the transactional outbox pattern and why is it needed?
It solves the dual-write problem: you can't atomically update your database and publish to Kafka. Instead, write the business change and the event into an outbox table in the same local transaction; a separate relay — a poller or CDC like Debezium — publishes outbox rows to the broker. Delivery is at-least-once, so consumers must be idempotent.
Key points:
- dual write problem
- event written in same transaction as business data
- outbox table
- relay or CDC publishes
- at-least-once delivery
- consumers must be idempotent
Keywords: dual write, outbox table, CDC, Debezium, at-least-once, idempotent

## Production Scenarios
### PAYMENT SERVICE FAILURE
difficulty: S | category: Microservices | xp: 250
Your order service has successfully created an order. Inventory has been reserved. The call to the payment service times out after 3 seconds.
Question: What happens next? Design the failure handling.
Thought process:
1. A timeout means the outcome is UNKNOWN — the payment may have succeeded
2. Never blindly compensate or blindly retry a charge
3. Retry with the same idempotency key so the payment is applied at most once
4. Or query the payment status by idempotency key before deciding
5. If confirmed failed (or retries exhausted): run compensations — release inventory, cancel order
6. If confirmed succeeded: continue the saga → confirm order
7. Persist saga state so a crash mid-way can resume
8. Publish events via the outbox; exhausted messages go to a DLQ with alerting
9. Wrap payment calls with a circuit breaker to fail fast during an outage
Flow:
- Order created
- Inventory reserved
- Payment call times out
- Outcome unknown → query status / retry with idempotency key
- Payment succeeded? -> YES: Confirm order | NO: Compensate
- Release inventory
- Cancel order → notify user
Concepts: Saga, Idempotency, Retry, Backoff, Circuit Breaker, Outbox, Compensating Action, Eventual Consistency, Dead Letter Queue

## Flashcards
- Why not 2PC across microservices? :: Blocking protocol, coordinator SPOF, poor availability, tight coupling.
- Circuit breaker states? :: Closed → Open → Half-open.

## Related
- kafka, database-transactions

# Database Transactions
id: database-transactions | category: Database | difficulty: Hard | importance: 5 | critical: yes

A transaction groups operations so they succeed or fail together (ACID). Isolation levels trade consistency for concurrency, and most databases implement them with MVCC and locks.

## Main Points
- **ACID** — Atomicity, Consistency, Isolation, Durability.
- **Isolation levels** — Read Uncommitted < Read Committed < Repeatable Read < Serializable.
- **Anomalies** — dirty read, non-repeatable read, phantom read, lost update, write skew.
- **MVCC** — readers see a snapshot; writers don't block readers.
- **Optimistic locking** — version column; update fails if the version changed (@Version).
- **Pessimistic locking** — SELECT … FOR UPDATE holds row locks.
- **@Transactional propagation** — REQUIRED (join or create), REQUIRES_NEW (suspend and start new).
- **Self-invocation trap** — calling a @Transactional method from the same class bypasses the proxy.

## Interview Answer
### 30 sec
A transaction guarantees ACID: all-or-nothing, consistent, isolated and durable. Isolation is tunable — Postgres defaults to Read Committed, MySQL InnoDB to Repeatable Read — and higher levels prevent more anomalies like non-repeatable and phantom reads at the cost of concurrency. Databases typically use MVCC so readers see snapshots without blocking writers. For contention I choose between optimistic locking with a version column and pessimistic SELECT FOR UPDATE.

## Keywords
- **Dirty read**: Reading another transaction's uncommitted data.
- **Non-repeatable read**: Same row read twice returns different values.
- **Phantom read**: Re-running a range query returns new rows.
- **MVCC**: Multi-version concurrency control — snapshots instead of read locks.
- **Optimistic locking**: Detect conflicts at commit using a version column.
- **SELECT FOR UPDATE**: Locks selected rows until the transaction ends.
- **Propagation**: How @Transactional behaves when a transaction already exists.

## Flowchart: Optimistic locking update
- Read row (version = 5)
- Modify in memory
- UPDATE … SET version = 6 WHERE id = ? AND version = 5
- Rows updated = 1? -> YES: Commit | NO: Conflict → retry or report

## Interview Questions
### [production, Hard] Two users book the last seat at the same time and both succeed. How do you prevent double booking?
It's a lost-update race: both read "1 seat left" and both write. Options: a conditional atomic update (UPDATE seats SET left = left - 1 WHERE id = ? AND left > 0, check rows affected); optimistic locking with a version column and retry; pessimistic SELECT … FOR UPDATE for high-contention rows; or a unique constraint on (seat, show) so the database rejects the duplicate. Make the booking API idempotent too.
Key points:
- lost update race condition
- conditional atomic update with rows affected
- optimistic locking version column
- pessimistic select for update
- unique constraint
- idempotent booking API
Keywords: lost update, optimistic locking, SELECT FOR UPDATE, unique constraint, idempotency

### [deep-dive, Medium] Why doesn't @Transactional work when I call the method from the same class?
Spring implements @Transactional with a proxy around the bean. A call from another bean goes through the proxy, which starts the transaction; a call to this.method() from inside the class bypasses the proxy, so no transaction is started. Fix by moving the method to another bean, injecting the proxy, or using TransactionTemplate.
Key points:
- Spring uses a proxy
- external calls go through the proxy
- self-invocation bypasses the proxy
- move method to another bean or use TransactionTemplate
Keywords: proxy, self-invocation, AOP, TransactionTemplate

## Flashcards
- Postgres default isolation? :: Read Committed.
- MySQL InnoDB default isolation? :: Repeatable Read.

## Related
- microservices-saga, java-exception-handling, caching-redis

# Caching & Redis
id: caching-redis | category: Caching | difficulty: Hard | importance: 4

Caching stores hot data in fast storage to cut latency and database load. Redis is an in-memory data-structure store commonly used as a distributed cache, with TTLs, eviction policies, persistence and replication.

## Main Points
- **Cache-aside** — app reads cache, on miss loads from DB and populates the cache.
- **Write-through / write-behind** — write to cache and DB synchronously / asynchronously.
- **TTL & eviction** — expire entries; evict with LRU/LFU under memory pressure.
- **Cache stampede** — many misses at once hammer the DB; use locking, request coalescing, jittered TTLs.
- **Cache penetration** — requests for non-existent keys; cache nulls or use a Bloom filter.
- **Redis execution** — commands run on a single main thread, so each command is atomic.
- **Persistence** — RDB snapshots and/or AOF log; replication with Sentinel or Cluster for HA.

## Interview Answer
### 30 sec
I usually use cache-aside: read from Redis, on a miss load from the database and write back with a TTL, and invalidate on writes. The hard parts are consistency and failure modes: stampedes when a hot key expires, penetration from missing keys, and what happens when Redis is down. I treat the cache as an optimization — the system must degrade gracefully to the database, with timeouts and circuit breakers around Redis.

## Keywords
- **Cache-aside**: Lazy loading pattern controlled by the application.
- **TTL**: Time-to-live after which a key expires.
- **Cache stampede**: Thundering herd of requests on a just-expired hot key.
- **Bloom filter**: Probabilistic set used to reject keys that definitely don't exist.
- **LRU / LFU**: Least-recently / least-frequently used eviction.
- **AOF**: Append-only file persistence in Redis.

## Flowchart: Cache-aside read
- Request for key
- In cache? -> YES: Return cached value | NO: Load from DB
- Write to cache with TTL (+ jitter)
- Return value

## Interview Questions
### [production, Hard] Your Redis cluster is unavailable. What happens?
It depends on how the cache is used. With cache-aside, every request falls through to the database, which may not survive the load — so protect it: short Redis timeouts, a circuit breaker to stop waiting on Redis, a small local in-process cache (e.g. Caffeine) for the hottest keys, rate limiting or load shedding, and alerts. If Redis held sessions, locks or rate-limit counters, those features fail too — decide fail-open vs fail-closed per use case. Afterwards, warm the cache gradually to avoid a stampede.
Key points:
- traffic falls through to the database
- database overload risk
- short timeouts and circuit breaker
- local in-process cache
- rate limiting or load shedding
- sessions and locks also affected
- fail-open vs fail-closed
- gradual cache warm-up
Keywords: circuit breaker, timeout, Caffeine, load shedding, stampede, fail-open

## Flashcards
- Fix a cache stampede? :: Mutex/request coalescing, jittered TTLs, early refresh.
- Fix cache penetration? :: Cache null results briefly or use a Bloom filter.

## Related
- database-transactions, system-design-notifications

# System Design: Notification System
id: system-design-notifications | category: System Design | difficulty: Hard | importance: 5 | critical: yes

A notification system delivers messages (push, email, SMS, in-app) to users reliably and at scale, honoring user preferences, rate limits and priorities while isolating flaky third-party providers.

## Main Points
- **Requirements first** — channels, volume, latency, priorities, delivery guarantees.
- **API + queue** — accept requests fast, enqueue, process asynchronously.
- **Per-channel workers** — separate queues so a slow SMS provider doesn't block push.
- **Preferences & templates** — opt-outs, quiet hours, localization.
- **Reliability** — retries with backoff, idempotency keys for dedupe, DLQ.
- **Provider failover** — multiple vendors per channel behind an adapter.
- **Rate limiting** — per user and per provider.
- **Tracking** — delivery status, analytics, audit.

## Interview Answer
### 60 sec
I'd start by clarifying channels, scale and guarantees. The design: a Notification API validates requests, attaches an idempotency key, and writes to a durable queue like Kafka, partitioned by user for ordering. A dispatcher checks user preferences and rate limits, renders templates, and routes to per-channel queues. Channel workers call providers through adapters with timeouts, retries with exponential backoff and circuit breakers, failing over to a secondary vendor; exhausted messages go to a DLQ. Status is stored for tracking, and high-priority messages like OTPs get their own fast lane so marketing blasts can't delay them.

## Flowchart: Notification pipeline
- Client → Notification API
- Validate + idempotency key
- Enqueue (Kafka)
- Dispatcher: preferences, rate limit, template
- Route to channel queue (push / email / SMS)
- Provider call succeeded? -> YES: Record delivered | NO: Retry with backoff
- Retries exhausted → DLQ + alert

## Interview Questions
### [system-design, Hard] Design a notification system.
Clarify requirements: channels, scale, latency, priority. Accept requests through an API that enqueues durably; a dispatcher applies preferences, rate limits and templates; per-channel queues and workers isolate providers; retries with backoff, idempotency keys for dedupe, a DLQ, provider failover, and a priority lane for OTPs. Store delivery status for tracking and analytics.
Key points:
- clarify requirements
- async queue between API and delivery
- per-channel queues and workers
- user preferences and templates
- rate limiting
- retries with backoff and idempotency
- dead letter queue
- provider failover
- priority lane for critical messages
Keywords: Kafka, idempotency key, DLQ, rate limiting, priority queue, provider failover, backoff

## Flashcards
- Why per-channel queues? :: Isolation — a slow provider can't block other channels.

## Related
- kafka, caching-redis, microservices-saga

# Observability & Latency Debugging
id: observability | category: Observability | difficulty: Hard | importance: 4 | critical: yes

Observability is the ability to understand a system's internal state from its outputs: metrics, logs and traces. In interviews it shows up as production debugging — how you find the cause of an incident quickly.

## Main Points
- **Three pillars** — metrics (what), logs (why), traces (where).
- **Percentiles** — p95/p99 reveal tail latency that averages hide.
- **RED method** — Rate, Errors, Duration for services.
- **USE method** — Utilization, Saturation, Errors for resources.
- **Distributed tracing** — trace/span IDs propagated across services (OpenTelemetry).
- **SLI / SLO** — measurable indicators and their targets drive alerting.
- **Correlation IDs** — tie logs across services to one request.

## Interview Answer
### 30 sec
I rely on the three pillars: metrics to see that something is wrong, traces to see where in the call graph time is spent, and logs to see why. I watch RED metrics per service and percentiles rather than averages, alert on SLO burn rates, and propagate trace and correlation IDs with OpenTelemetry so one request can be followed across services.

## Keywords
- **p99**: Latency below which 99% of requests complete.
- **RED**: Rate, Errors, Duration.
- **USE**: Utilization, Saturation, Errors.
- **Span**: One timed operation within a distributed trace.
- **SLO**: Service-level objective, e.g. 99.9% of requests under 300ms.
- **Burn rate**: How fast the error budget is being consumed.

## Interview Questions
### [behavioral, Medium] Tell me about a production problem you solved.
Use STAR. Situation: the system, scale and what broke. Task: your responsibility. Action: how you investigated — metrics, traces, hypotheses you ruled out — and the fix, including trade-offs. Result: the measurable impact and what you changed to prevent recurrence (alerts, tests, runbooks). Pull a real story from your Project Experience section.
Key points:
- situation with scale and impact
- your specific role
- structured investigation
- root cause
- fix and trade-offs
- measurable result
- prevention afterwards
Keywords: STAR, root cause, metrics, impact, postmortem

## Production Scenarios
### API latency spike
difficulty: Hard | category: Observability | xp: 120
Your API suddenly becomes slow in production. p95 latency increased from 200ms → 2 seconds.
Question: What do you investigate?
Thought process:
1. Check metrics — when did it start, which endpoints, all instances or some?
2. Check p95/p99 — tail only, or the whole distribution shifted?
3. Check DB latency — slow queries, lock waits, connection pool saturation
4. Check downstream calls — which dependency got slower?
5. Check thread pools — active threads, queue depth, rejections
6. Check CPU/memory — saturation, noisy neighbours, throttling
7. Check GC — pause times and frequency
8. Check Kafka lag — if the API depends on async results
9. Check recent deployments / config changes — roll back if correlated
10. Check distributed traces — find the span where time is spent
Concepts: p95, p99, distributed tracing, connection pool, GC, thread pool, rollback

## Flashcards
- Why percentiles over averages? :: Averages hide tail latency that users actually feel.

## Related
- advanced-multithreading, jvm-gc, kafka
