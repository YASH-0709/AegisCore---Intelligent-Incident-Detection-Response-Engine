import { ServiceMeta } from '../types/engine';

export const MAX_SERVICES = 8;
export const WINDOW_SIZE = 30;
export const BUFFER_SIZE = 512;
export const MAX_EVENTS = 1024;
export const MAX_INCIDENTS = 256;
export const CORRELATION_WINDOW_SECONDS = 20;

export const SERVICES_CONFIG: ServiceMeta[] = [
  {
    id: 0,
    name: 'auth-service',
    dependsOnIndex: 3, // inventory-db
    role: 'Authentication & JWT Token Minting',
    description: 'Validates user credentials, sessions, and permissions via database lookup.',
    baselineLatency: 45,
    category: 'edge',
  },
  {
    id: 1,
    name: 'payment-gateway',
    dependsOnIndex: 2, // order-api
    role: 'Payment Processing & Settlement',
    description: 'Executes financial transactions against order records.',
    baselineLatency: 75,
    category: 'edge',
  },
  {
    id: 2,
    name: 'order-api',
    dependsOnIndex: 3, // inventory-db
    role: 'Order Lifecycle & Checkout',
    description: 'Coordinates cart verification, stock reservations, and order state.',
    baselineLatency: 55,
    category: 'core',
  },
  {
    id: 3,
    name: 'inventory-db',
    dependsOnIndex: -1, // Root infrastructure
    role: 'Primary ACID Data Store',
    description: 'Cluster backbone persisting products, accounts, balances, and inventory.',
    baselineLatency: 28,
    category: 'data',
  },
  {
    id: 4,
    name: 'user-service',
    dependsOnIndex: 3, // inventory-db
    role: 'Profile & Account Management',
    description: 'Serves user profile metadata, preferences, and enterprise tenants.',
    baselineLatency: 40,
    category: 'core',
  },
  {
    id: 5,
    name: 'notification-svc',
    dependsOnIndex: 0, // auth-service
    role: 'Push, SMS & Email Dispatcher',
    description: 'Dispatches critical transactional alerts after user token verification.',
    baselineLatency: 60,
    category: 'async',
  },
  {
    id: 6,
    name: 'analytics-pipeline',
    dependsOnIndex: 4, // user-service
    role: 'Clickstream & Event Telemetry ETL',
    description: 'Aggregates behavioral telemetry, attributing sessions to user profiles.',
    baselineLatency: 65,
    category: 'async',
  },
  {
    id: 7,
    name: 'cache-redis',
    dependsOnIndex: 3, // inventory-db
    role: 'In-Memory Query Cache',
    description: 'Low-latency key-value cache layer backed by inventory-db store.',
    baselineLatency: 12,
    category: 'data',
  },
];

export const SERVICE_NAMES = SERVICES_CONFIG.map((s) => s.name);

export const C_SOURCE_CODE = `/* ========================================================================= */
/*      REAL-TIME INTELLIGENT INCIDENT DETECTION & RESPONSE ENGINE           */
/*   Multi-threaded Event Stream Analysis, Z-Score Anomaly & Cascades        */
/* ========================================================================= */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <pthread.h>
#include <unistd.h>
#include <time.h>
#include <math.h>
#include <stdbool.h>

#define MAX_EVENTS 1024
#define MAX_INCIDENTS 256
#define MAX_SERVICES 8
#define WINDOW_SIZE 30
#define BUFFER_SIZE 512

/* --- DATA STRUCTURES --- */

typedef enum {
    LOG_INFO,
    LOG_WARNING,
    LOG_ERROR,
    LOG_CRITICAL
} LogSeverity;

typedef enum {
    SEV_LOW = 1,
    SEV_MEDIUM,
    SEV_HIGH,
    SEV_CRITICAL
} IncidentSeverity;

typedef enum {
    INCIDENT_OPEN,
    INCIDENT_ACKNOWLEDGED,
    INCIDENT_INVESTIGATING,
    INCIDENT_RESOLVED
} IncidentStatus;

typedef struct {
    int event_id;
    time_t timestamp;
    char source[32];
    char service_name[32];
    LogSeverity log_level;
    double latency_ms;
    double error_rate;
    char message[128];
} RawEvent;

typedef struct {
    int incident_id;
    time_t created_at;
    time_t updated_at;
    char primary_service[32];
    IncidentSeverity severity;
    IncidentStatus status;
    int correlated_event_ids[MAX_EVENTS];
    int event_count;
    char summary[256];
    char root_cause_hypothesis[256];
    bool is_cascading_failure;
} Incident;

typedef struct {
    double latency_history[WINDOW_SIZE];
    int history_idx;
    int history_count;
    double mean_latency;
    double stddev_latency;
    double ewma_latency;
    double alpha; // EWMA decay factor
} StatisticalWindow;

typedef struct {
    RawEvent buffer[BUFFER_SIZE];
    int head;
    int tail;
    int count;
    pthread_mutex_t mutex;
    pthread_cond_t not_full;
    pthread_cond_t not_empty;
} CircularEventBuffer;

/* --- GLOBAL STATE --- */

CircularEventBuffer event_queue;
Incident incident_pool[MAX_INCIDENTS];
int incident_count = 0;
pthread_mutex_t incident_mutex = PTHREAD_MUTEX_INITIALIZER;

StatisticalWindow service_stats[MAX_SERVICES];
char services[MAX_SERVICES][32] = {
    "auth-service",
    "payment-gateway",
    "order-api",
    "inventory-db",
    "user-service",
    "notification-svc",
    "analytics-pipeline",
    "cache-redis"
};

bool running = true;
int global_event_id_counter = 1;

/* Dependency Graph: Index -> Target Index */
int service_dependencies[MAX_SERVICES] = {
    3, // auth-service depends on inventory-db
    2, // payment-gateway depends on order-api
    3, // order-api depends on inventory-db
    -1,// inventory-db has no dependency (Root infrastructure)
    3, // user-service depends on inventory-db
    0, // notification-svc depends on auth-service
    4, // analytics-pipeline depends on user-service
    3  // cache-redis depends on inventory-db
};

/* Statistical anomaly detection, EWMA, and incident correlation omitted for preview */
`;
