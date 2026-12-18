import {
  FaDatabase,
  FaMemory,
  FaCogs,
  FaLock,
} from "react-icons/fa";

export function buildSystemServices(checks) {
  return [
    {
      id: "database",
      name: "PostgreSQL Database",
      subtitle: "Users, assessments, attempts & resource text",
      icon: FaDatabase,
      status: checks.database === true ? "healthy" : "unhealthy",
      statusLabel: checks.database === true ? "Connected & Healthy" : "Connection Failed",
      details: checks.database === true
        ? "Active connection pool with Drizzle ORM. Ready for queries."
        : "Database ping failed. Check DATABASE_URL and network reachability.",
    },
    {
      id: "redis",
      name: "Redis Memory Cache",
      subtitle: "Rate-limiting & queue state store",
      icon: FaMemory,
      status: checks.redis === true ? "healthy" : checks.redis === "disabled" ? "warning" : "unhealthy",
      statusLabel:
        checks.redis === true
          ? "Connected (Distributed Cache)"
          : checks.redis === "disabled"
          ? "In-Memory Fallback (Single Node)"
          : "Connection Failed",
      details:
        checks.redis === true
          ? "Active Redis client handling distributed rate limits and job queues."
          : checks.redis === "disabled"
          ? "REDIS_URL not configured. Utilizing local in-memory store for rate-limits."
          : "Redis client error. Check REDIS_URL and server status.",
    },
    {
      id: "asyncJobs",
      name: "BullMQ Background Workers",
      subtitle: "Asynchronous assessment generation",
      icon: FaCogs,
      status: checks.asyncJobs === "enabled" ? "healthy" : "neutral",
      statusLabel: checks.asyncJobs === "enabled" ? "Background Queue Active" : "Synchronous Execution",
      details:
        checks.asyncJobs === "enabled"
          ? "BullMQ worker processing generation jobs asynchronously via Redis."
          : "USE_ASYNC_JOBS disabled. Assessment questions generate synchronously per attempt.",
    },
    {
      id: "encryption",
      name: "AI Key Encryption",
      subtitle: "AES-256-GCM for stored provider keys",
      icon: FaLock,
      status: checks.encryption === "enabled" ? "healthy" : "unhealthy",
      statusLabel: checks.encryption === "enabled" ? "Keys Encrypted at Rest" : "ENCRYPTION_KEY Missing",
      details:
        checks.encryption === "enabled"
          ? "AI provider keys are encrypted before they are saved to the database."
          : "Set ENCRYPTION_KEY in the backend .env. New AI keys cannot be saved until it is set.",
    },
  ];
}
