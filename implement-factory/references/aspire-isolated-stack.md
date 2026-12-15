# Isolated Aspire stack per ticket

Use this with the official `aspire` skill. It covers what the factory needs to
run several ticket stacks at the same time from one clone.

## Parameterize ports and the data volume

Read every host port and the database volume name from AppHost configuration,
with the current values as defaults. For a C# AppHost:

```csharp
int MysqlPort = int.Parse(builder.Configuration["Parameters:mysql-port"] ?? "3307");
string DbVolume = builder.Configuration["Parameters:db-volume"] ?? "app-db-data";
```

Do not use `ParameterResource.Value`; it is obsolete.

If the AppHost pins host ports in code, this is a bootstrap change for the
ticket PR. If the change is larger than reading existing values from
configuration, stop and ask the user.

## Remove fixed dashboard ports

Fixed ports in `aspire.config.json` or `apphost.run.json`, such as
`ASPIRE_RESOURCE_SERVICE_ENDPOINT_URL` or `applicationUrl`, make the second
stack fail with `address already in use`. Without them, each run gets its own
dashboard port.

## Start a ticket stack

Override parameters with `Parameters__<name>=<value>` environment variables.
Names that contain `-` cannot use the shell's `VAR=x cmd` prefix, so use `env`:

```bash
env Parameters__mysql-port=3308 Parameters__php-host-port=8010 \
    Parameters__db-volume=<ticket-id>-db-data \
    nohup aspire run > <evidence-dir>/aspire-run.log 2>&1 &
```

- Choose ports that no other process is listening on. Keep them for the life
  of the worktree.
- Give each ticket its own volume. Two databases on one volume corrupt data.
- On macOS 15 and later, host ports below 1024 need root. Use ports from 1024
  up.

Each run gets its own network, container suffix, dashboard and token.

## Check readiness

- `docker ps` shows the containers `Up (healthy)`.
- `curl -s -o /dev/null -w "%{http_code}" http://localhost:<app-port>/` returns
  the expected status.
- The dashboard login URL with its token is printed at start. It is also in
  the newest `~/.aspire/logs/cli_*.log`. The token changes on every restart.
- A new volume starts empty. Load the project's synthetic fixtures before
  testing.

## Stop a stack

Stop the `aspire run` process with `kill <pid>`; Aspire stops the containers it
created. Remove containers left in `Exited (255)` with `docker rm -f`. The first
image build can take several minutes; later builds use the layer cache.
