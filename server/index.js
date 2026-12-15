require('dotenv').config();

const express = require('express');
const { createClient } = require('@libsql/client');

const databaseUrl = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!databaseUrl || !authToken) {
  throw new Error('Configura TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en el archivo .env.');
}

const database = createClient({
  url: databaseUrl,
  authToken,
});
const app = express();
const statusExpression = `CASE
  WHEN NULLIF(TRIM("inicio"), '') IS NOT NULL AND NULLIF(TRIM("fin"), '') IS NOT NULL THEN 'Finalizado'
  WHEN NULLIF(TRIM("inicio"), '') IS NOT NULL THEN 'Iniciado'
  ELSE 'Pendiente'
END`;

app.use(express.json({ limit: '10kb' }));

app.get('/api/rpks', async (request, response) => {
  try {
    await database.execute(
      `UPDATE "RPKs" SET "status" = ${statusExpression} WHERE "status" IS NOT (${statusExpression})`
    );
    const result = await database.execute(
      'SELECT "RPK" AS rpk, asignado, inicio, fin, "status" AS status FROM "RPKs" ORDER BY "RPK"'
    );

    return response.json(result.rows.map((row) => ({
      rpk: row.rpk,
      asignado: row.asignado,
      inicio: row.inicio,
      fin: row.fin,
      status: row.status,
    })));
  } catch (error) {
    console.error('Error al consultar los RPK en Turso:', error);
    return response.status(500).json({ error: 'No se pudieron cargar los RPK.' });
  }
});

app.post('/api/rpk', async (request, response) => {
  const rpk = request.body?.rpk;

  if (typeof rpk !== 'string' || !rpk.trim()) {
    return response.status(400).json({ error: 'El RPK es obligatorio.' });
  }

  try {
    await database.execute({
      sql: 'INSERT INTO "RPKs" ("RPK", "status") VALUES (?, ?)',
      args: [rpk.trim(), 'Pendiente'],
    });

    return response.status(201).json({ message: 'RPK registrado correctamente.' });
  } catch (error) {
    console.error('Error al guardar el RPK en Turso:', error);
    return response.status(500).json({ error: 'No se pudo guardar el RPK en la base de datos.' });
  }
});

app.patch('/api/rpk/hora', async (request, response) => {
  const { rpk, campo } = request.body || {};
  const columna = campo === 'inicio' || campo === 'fin' ? campo : null;

  if (typeof rpk !== 'string' || !rpk.trim() || !columna) {
    return response.status(400).json({ error: 'RPK y campo de hora válidos son obligatorios.' });
  }

  const hora = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());

  try {
    const result = await database.execute({
      sql: `UPDATE "RPKs" SET "${columna}" = ?, "status" = ${statusExpression} WHERE "RPK" = ?`,
      args: [hora, rpk.trim()],
    });

    if (result.rowsAffected === 0) {
      return response.status(404).json({ error: 'No se encontró el RPK.' });
    }

    const statusResult = await database.execute({
      sql: 'SELECT "status" AS status FROM "RPKs" WHERE "RPK" = ?',
      args: [rpk.trim()],
    });

    return response.json({ campo: columna, hora, status: statusResult.rows[0].status });
  } catch (error) {
    console.error(`Error al actualizar ${columna} en Turso:`, error);
    return response.status(500).json({ error: 'No se pudo actualizar la hora en la base de datos.' });
  }
});

app.patch('/api/rpk/iniciar', async (request, response) => {
  const { rpk, asignado } = request.body || {};

  if (typeof rpk !== 'string' || !rpk.trim() || typeof asignado !== 'string' || !asignado.trim()) {
    return response.status(400).json({ error: 'RPK y nombre válidos son obligatorios.' });
  }

  const hora = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
  const nombre = asignado.trim();

  try {
    const result = await database.execute({
      sql: `UPDATE "RPKs" SET "asignado" = ?, "inicio" = ?, "status" = ${statusExpression} WHERE "RPK" = ?`,
      args: [nombre, hora, rpk.trim()],
    });

    if (result.rowsAffected === 0) {
      return response.status(404).json({ error: 'No se encontró el RPK.' });
    }

    const statusResult = await database.execute({
      sql: 'SELECT "status" AS status FROM "RPKs" WHERE "RPK" = ?',
      args: [rpk.trim()],
    });

    return response.json({ campo: 'inicio', hora, asignado: nombre, status: statusResult.rows[0].status });
  } catch (error) {
    console.error('Error al iniciar el RPK en Turso:', error);
    return response.status(500).json({ error: 'No se pudo iniciar el RPK en la base de datos.' });
  }
});

const port = Number(process.env.API_PORT || 3001);

app.listen(port, () => {
  console.log(`API lista en http://localhost:${port}`);
});
