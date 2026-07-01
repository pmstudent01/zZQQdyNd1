const http = require('http');
const PORT = process.env.PORT || 3002;

// ---------------------------------------------------------------------------
// State keys (namespaced under slug "vehicle-service")
// ---------------------------------------------------------------------------
// vehicle-service:vehicles  → Array of vehicle objects
// vehicle-service:nextId    → Integer auto-increment counter
// ---------------------------------------------------------------------------

// Seed data matching the real API contract examples (index.yaml / README.md)
const SEED_VEHICLES = [
  { id: 1, nickName: 'The Lisa Marie', vin: '4M2DV11W4RDJ53329', make: 'Mercury', model: 'Villager', year: '1994', miles: 159864 },
  { id: 2, nickName: 'Dolly',          vin: 'JN8AZ2KR1AT169594', make: 'Nissan',  model: 'Cube',    year: '2010', miles: 59000  },
  { id: 3, nickName: 'Fred',           vin: 'JN8AZ2KR1AT169545', make: 'Ford',    model: 'Explorer', year: '2016', miles: 6400  }
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

function noContent(res) {
  res.writeHead(204);
  res.end();
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

// Extract numeric id from a path like /vehicles/42
function extractId(url) {
  const m = url.match(/^\/vehicles\/(\d+)(?:\?.*)?$/);
  return m ? parseInt(m[1], 10) : null;
}

// ---------------------------------------------------------------------------
// Route handlers (all async — they receive pre-loaded state)
// ---------------------------------------------------------------------------

// @endpoint GET /vehicles
async function getAllVehicles(req, res) {
  const vehicles = (await pm.state.get('vehicle-service:vehicles')) || SEED_VEHICLES;
  json(res, 200, vehicles);
}

// @endpoint POST /vehicles
async function createVehicle(req, res) {
  let body;
  try { body = await readBody(req); }
  catch (_) {
    return json(res, 400, { message: 'Bad request body.' });
  }

  if (!body.vin) {
    return json(res, 400, { message: 'Request body missing required attribute: vin' });
  }

  const vehicles = (await pm.state.get('vehicle-service:vehicles')) || SEED_VEHICLES.slice();
  const duplicate = vehicles.find(v => v.vin === body.vin);
  if (duplicate) {
    return json(res, 409, {
      message: `Vehicle with VIN ${body.vin} already exists. Existing vehicle ID: ${duplicate.id}`
    });
  }

  let nextId = (await pm.state.get('vehicle-service:nextId')) || (Math.max(...vehicles.map(v => v.id)) + 1);
  const newVehicle = {
    id:       nextId,
    nickName: body.nickName || '',
    vin:      body.vin,
    make:     body.make    || '',
    model:    body.model   || '',
    year:     body.year    || '',
    miles:    body.miles   || 0
  };

  vehicles.push(newVehicle);
  await pm.state.set('vehicle-service:vehicles', vehicles);
  await pm.state.set('vehicle-service:nextId', nextId + 1);

  json(res, 201, newVehicle);
}

// @endpoint GET /vehicles/:id
async function getVehicle(req, res, id) {
  const vehicles = (await pm.state.get('vehicle-service:vehicles')) || SEED_VEHICLES;
  const vehicle = vehicles.find(v => v.id === id);
  if (!vehicle) {
    return json(res, 404, { message: `Vehicle with id: ${id} not found.` });
  }
  json(res, 200, vehicle);
}

// @endpoint PATCH /vehicles/:id
async function updateVehicle(req, res, id) {
  let body;
  try { body = await readBody(req); }
  catch (_) {
    return json(res, 400, { message: 'Bad request body.' });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
    return json(res, 400, { message: 'Bad request body.' });
  }

  const vehicles = (await pm.state.get('vehicle-service:vehicles')) || SEED_VEHICLES.slice();
  const idx = vehicles.findIndex(v => v.id === id);
  if (idx === -1) {
    return json(res, 404, { message: `Vehicle with id: ${id} not found.` });
  }

  const allowed = ['nickName', 'vin', 'make', 'model', 'year', 'miles'];
  allowed.forEach(field => {
    if (body[field] !== undefined) vehicles[idx][field] = body[field];
  });

  await pm.state.set('vehicle-service:vehicles', vehicles);
  json(res, 200, vehicles[idx]);
}

// @endpoint DELETE /vehicles/:id
async function deleteVehicle(req, res, id) {
  const vehicles = (await pm.state.get('vehicle-service:vehicles')) || SEED_VEHICLES.slice();
  const idx = vehicles.findIndex(v => v.id === id);
  if (idx === -1) {
    return json(res, 404, { message: `Vehicle with id: ${id} not found.` });
  }

  vehicles.splice(idx, 1);
  await pm.state.set('vehicle-service:vehicles', vehicles);
  noContent(res);
}

// @endpoint GET /health
function healthCheck(req, res) {
  json(res, 200, { status: 'ok', service: 'vehicle-service', mock: 'agent-mode-mock' });
}

// @endpoint DELETE /vehicles  (reset state to seed data — useful for test setup)
async function resetState(req, res) {
  await pm.state.set('vehicle-service:vehicles', SEED_VEHICLES.slice());
  await pm.state.set('vehicle-service:nextId', SEED_VEHICLES.length + 1);
  json(res, 200, { message: 'State reset to seed data.', vehicles: SEED_VEHICLES });
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const { method, url } = req;
  // Strip query string for routing
  const path = url.split('?')[0];

  try {
    // Health check
    if (method === 'GET' && path === '/health') {
      return healthCheck(req, res);
    }

    // Reset endpoint (test utility)
    if (method === 'DELETE' && path === '/vehicles' && url.includes('reset=true')) {
      return await resetState(req, res);
    }

    // GET /vehicles
    if (method === 'GET' && path === '/vehicles') {
      return await getAllVehicles(req, res);
    }

    // POST /vehicles
    if (method === 'POST' && path === '/vehicles') {
      return await createVehicle(req, res);
    }

    // /vehicles/:id routes
    const id = extractId(path);
    if (id !== null) {
      if (method === 'GET')    return await getVehicle(req, res, id);
      if (method === 'PATCH')  return await updateVehicle(req, res, id);
      if (method === 'DELETE') return await deleteVehicle(req, res, id);
    }

    // 404 fallback
    json(res, 404, { message: `Route not found: ${method} ${path}` });

  } catch (err) {
    console.error('[agent-mode-mock] Unhandled error:', err);
    json(res, 500, { message: 'An unexpected error occurred.' });
  }
});

server.listen(PORT, () => {
  console.log(`[agent-mode-mock] Vehicle Service digital twin running on port ${PORT}`);
});
