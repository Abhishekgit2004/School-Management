const config = {
  _id: 'rs0',
  members: [{ _id: 0, host: 'mongo:27017' }],
};

try {
  const status = rs.status();
  print(`Replica set already initialized: ${status.set}`);
} catch (error) {
  print('Initializing MongoDB replica set...');
  rs.initiate(config);
}

let attempts = 0;
while (attempts < 30) {
  try {
    const status = rs.status();
    const primary = status.members.find((member) => member.stateStr === 'PRIMARY');
    if (primary) {
      print(`MongoDB replica set ready. Primary: ${primary.name}`);
      quit(0);
    }
  } catch (error) {
    // Replica set election is still in progress.
  }

  attempts += 1;
  sleep(1000);
}

print('MongoDB replica set did not become ready in time.');
quit(1);
