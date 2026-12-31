# Mermaid Clean View — Examples

## Horizontal flowchart

```mermaid
flowchart LR
    A[Client] -->|Request| B[API]
    B -->|Read| C[(Database)]
    C -.->|Response| B
    B --> A
```

## Vertical flowchart

```mermaid
flowchart TD
    A[Start] --> B{Authorized?}
    B -->|Yes| C[Continue]
    B -->|No| D[Denied]
    C --> E[Complete]
```

## Sequence diagram

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Database
    Client->>API: Request
    API->>Database: Query
    Database-->>API: Result
    API-->>Client: Response
```

## State diagram

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Running
    Running --> Complete
    Complete --> [*]
```
