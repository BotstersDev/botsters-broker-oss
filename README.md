# Botsters Broker

**Cloud-native secret management and inference proxy for AI agents**

Botsters Broker is a secure, lightweight server that sits between your AI agents and external APIs. It manages your API keys safely while providing a unified inference proxy for multiple LLM providers.

## 🚀 Quick Start

### Install & Run

```bash
# With npm
npm install -g @botsters/broker
botsters-broker

# Or with Docker
docker run -p 8787:8787 -v ./data:/app/data botsters/broker

# Or with Docker Compose
curl -O https://raw.githubusercontent.com/botsters/broker/main/docker-compose.yml
docker-compose up -d
```

Visit [http://localhost:8787/dashboard](http://localhost:8787/dashboard) to access the admin UI.

### First Steps

1. **Add your API keys** - Store your Anthropic, OpenAI, etc. tokens securely
2. **Create agents** - Generate scoped tokens for your AI agents
3. **Use the inference proxy** - Make LLM API calls through the broker
4. **Register actuators** - Connect remote execution environments (optional)

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   AI Agent      │    │  Botsters       │    │   LLM APIs      │
│                 │    │  Broker         │    │                 │
│  ┌───────────┐  │    │  ┌───────────┐  │    │  ┌───────────┐  │
│  │ Your Code │  │───▶│  │  Proxy    │  │───▶│  │ Anthropic │  │
│  └───────────┘  │    │  └───────────┘  │    │  │  OpenAI   │  │
│                 │    │  ┌───────────┐  │    │  │  Google   │  │
│  Uses scoped    │    │  │ Vault     │  │    │  │   etc.    │  │
│  agent token    │    │  └───────────┘  │    │  └───────────┘  │
└─────────────────┘    │  ┌───────────┐  │    └─────────────────┘
                       │  │ Commands  │  │
┌─────────────────┐    │  └───────────┘  │    ┌─────────────────┐
│  Actuators      │    │       │         │    │   Admin UI      │
│                 │    │   WebSocket     │    │                 │
│  ┌───────────┐  │◀───│    Hub         │    │  ┌───────────┐  │
│  │  Remote   │  │    │                 │    │  │  Human    │  │
│  │  Servers  │  │    │  Stores real    │    │  │   Admin   │  │
│  └───────────┘  │    │  API keys       │    │  └───────────┘  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Core Components

- **Inference Proxy**: Round-robin load balancing across multiple API tokens
- **Encrypted Vault**: AES-256-GCM encryption for API keys at rest
- **Agent Authentication**: Scoped tokens with capability-based access control
- **WebSocket Hub**: Real-time command routing to remote actuators
- **Admin Web UI**: Human-friendly interface for management
- **Single/Multi-Tenant**: Flexible deployment modes

## 📋 Configuration

### Environment Variables

```bash
# Basic Configuration
BROKER_MODE=single          # 'single' or 'multi' (default: single)
HTTP_PORT=8787             # Server port (default: 8787)
DB_PATH=./data/broker.db   # SQLite database path

# Security
MASTER_KEY=<64-char-hex>   # Auto-generated in single mode
ADMIN_PASSWORD=mysecret    # Optional admin password (single mode)

# Advanced
WS_HEARTBEAT_MS=30000      # WebSocket heartbeat interval
COMMAND_TTL_MS=300000      # Command timeout (5 minutes)
```

### Single vs Multi-Tenant Mode

**Single-Tenant (Default)**
- One account, auto-created on first boot
- Optional admin password, or no auth for local development
- Perfect for personal use, small teams, self-hosted deployments

**Multi-Tenant**
- Full user registration and session management
- Separate accounts with isolated data
- Designed for SaaS deployments

## 🔑 API Usage

### Inference Proxy

```bash
# Make LLM API calls through the broker
curl -X POST http://localhost:8787/v1/inference \
  -H "Authorization: Bearer seks_agent_..." \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "anthropic",
    "model": "claude-3-sonnet-20240229",
    "messages": [
      {"role": "user", "content": "Hello, world!"}
    ]
  }'
```

### Secret Management

```bash
# List secrets
curl -H "Authorization: Bearer seks_agent_..." \
  http://localhost:8787/v1/secrets

# Get specific secret
curl -H "Authorization: Bearer seks_agent_..." \
  http://localhost:8787/v1/secrets/ANTHROPIC_TOKEN
```

### Command & Control (Optional)

```bash
# List connected actuators
curl -H "Authorization: Bearer seks_agent_..." \
  http://localhost:8787/v1/actuators

# Send command to actuator
curl -X POST http://localhost:8787/v1/command \
  -H "Authorization: Bearer seks_agent_..." \
  -d '{
    "capability": "shell",
    "actuator_id": "actuator_xyz",
    "payload": {"command": "ls -la"}
  }'
```

## 🐳 Docker

### Dockerfile

```dockerfile
FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 8787
VOLUME ["/app/data"]
CMD ["npm", "start"]
```

### Docker Compose

```yaml
version: '3.8'
services:
  broker:
    image: botsters/broker:latest
    ports:
      - "8787:8787"
    volumes:
      - ./data:/app/data
    environment:
      - BROKER_MODE=single
      - ADMIN_PASSWORD=changeme
    restart: unless-stopped
```

## 🔒 Security

- **Encryption at Rest**: All secrets encrypted with AES-256-GCM
- **Token-Based Auth**: Scoped agent tokens with capability restrictions
- **No Token Storage**: Proxy tokens are generated, not stored API keys
- **Audit Logging**: Full audit trail of all secret access and commands
- **Capability Grants**: Fine-grained permission system per agent

## 🛠️ Development

```bash
# Clone and setup
git clone https://github.com/botsters/broker.git
cd broker
npm install

# Start in development mode
npm run dev

# Run tests
npm test

# Build for production
npm run build
npm start
```

## 📦 Supported Providers

**Inference Proxy**
- Anthropic (Claude) - API keys and OAuth tokens
- OpenAI (GPT-4, GPT-3.5) - API keys
- Google AI (Gemini) - API keys
- Additional providers easily added

**Secrets Vault**
- Any provider: AWS, GitHub, Notion, Brave Search, etc.
- Custom providers supported
- Automatic capability grants for new secrets

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Development Setup

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality  
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🔗 Links

- **Documentation**: [docs.botsters.ai/broker](https://docs.botsters.ai/broker)
- **GitHub**: [github.com/botsters/broker](https://github.com/botsters/broker)
- **Issues**: [github.com/botsters/broker/issues](https://github.com/botsters/broker/issues)
- **Docker Hub**: [hub.docker.com/r/botsters/broker](https://hub.docker.com/r/botsters/broker)
- **NPM**: [npmjs.com/package/@botsters/broker](https://npmjs.com/package/@botsters/broker)

---

**Built with ❤️ by the Botsters team**