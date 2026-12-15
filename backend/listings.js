const express = require('express');

const TYPES = ['individual', 'company'];
const PHONE_REGEX = /^[0-9+\-\s]{7,20}$/;

// Checks and cleans the listing form. Returns { error } or { data }.
function parseListing(body) {
  const name = String(body.name || '').trim();
  const type = body.type;
  const phone = String(body.phone || '').trim();
  const description = String(body.description || '').trim();
  const experienceYears = Number.parseInt(body.experience_years, 10);
  const areaId = Number.parseInt(body.area_id, 10);
  const rawServices = Array.isArray(body.service_ids) ? body.service_ids : [];
  const serviceIds = [...new Set(rawServices.map((id) => Number.parseInt(id, 10)))];

  if (name.length < 2 || name.length > 100) {
    return { error: 'Name must be 2 to 100 characters' };
  }
  if (!TYPES.includes(type)) {
    return { error: 'Type must be individual or company' };
  }
  if (!PHONE_REGEX.test(phone)) {
    return { error: 'Enter a valid phone number (digits, spaces, + and - only)' };
  }
  if (description.length > 500) {
    return { error: 'Description must be 500 characters or fewer' };
  }
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 60) {
    return { error: 'Experience must be a whole number from 0 to 60' };
  }
  if (!Number.isInteger(areaId) || areaId < 1) {
    return { error: 'Choose an area' };
  }
  if (
    serviceIds.length < 1 ||
    serviceIds.length > 5 ||
    !serviceIds.every((id) => Number.isInteger(id) && id > 0)
  ) {
    return { error: 'Choose 1 to 5 services' };
  }

  return {
    data: { name, type, phone, description, experienceYears, areaId, serviceIds },
  };
}

module.exports = function listingRoutes(pool, requireAuth, providerSelect) {
  const router = express.Router();

  function requireProvider(req, res, next) {
    if (req.user.role !== 'provider') {
      return res.status(403).json({ error: 'Only provider accounts can have a listing' });
    }
    next();
  }

  async function fetchListing(id) {
    const result = await pool.query(`${providerSelect} WHERE p.id = $1`, [id]);
    return result.rows[0];
  }

  async function checkReferences(areaId, serviceIds) {
    const area = await pool.query('SELECT 1 FROM areas WHERE id = $1', [areaId]);
    if (area.rows.length === 0) return 'Choose a valid area';
    const found = await pool.query(
      'SELECT id FROM services WHERE id = ANY($1::int[])',
      [serviceIds]
    );
    if (found.rows.length !== serviceIds.length) return 'Choose valid services';
    return null;
  }

  // GET /api/providers/mine  ->  { listing: {...} } or { listing: null }
  router.get('/mine', requireAuth, async (req, res) => {
    try {
      const own = await pool.query('SELECT id FROM providers WHERE user_id = $1', [
        req.user.id,
      ]);
      if (own.rows.length === 0) {
        return res.json({ listing: null });
      }
      res.json({ listing: await fetchListing(own.rows[0].id) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to load your listing' });
    }
  });

  // POST /api/providers  ->  create my listing (one per provider account)
  router.post('/', requireAuth, requireProvider, async (req, res) => {
    const parsed = parseListing(req.body || {});
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }
    const d = parsed.data;

    const client = await pool.connect();
    try {
      const refError = await checkReferences(d.areaId, d.serviceIds);
      if (refError) {
        return res.status(400).json({ error: refError });
      }
      const existing = await client.query('SELECT id FROM providers WHERE user_id = $1', [
        req.user.id,
      ]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'You already have a listing. Edit it instead.' });
      }

      await client.query('BEGIN');
      const inserted = await client.query(
        `INSERT INTO providers
           (name, type, phone, description, experience_years, area_id, user_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [d.name, d.type, d.phone, d.description, d.experienceYears, d.areaId, req.user.id]
      );
      const providerId = inserted.rows[0].id;
      await client.query(
        `INSERT INTO provider_services (provider_id, service_id)
         SELECT $1, UNNEST($2::int[])`,
        [providerId, d.serviceIds]
      );
      await client.query('COMMIT');

      res.status(201).json({ listing: await fetchListing(providerId) });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (err.code === '23505' && err.constraint === 'providers_user_id_key') {
        return res.status(409).json({ error: 'You already have a listing. Edit it instead.' });
      }
      console.error(err);
      res.status(500).json({ error: 'Could not create your listing' });
    } finally {
      client.release();
    }
  });

  // PUT /api/providers/mine  ->  update my listing
  router.put('/mine', requireAuth, requireProvider, async (req, res) => {
    const parsed = parseListing(req.body || {});
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }
    const d = parsed.data;

    const client = await pool.connect();
    try {
      const refError = await checkReferences(d.areaId, d.serviceIds);
      if (refError) {
        return res.status(400).json({ error: refError });
      }
      const own = await client.query('SELECT id FROM providers WHERE user_id = $1', [
        req.user.id,
      ]);
      if (own.rows.length === 0) {
        return res.status(404).json({ error: 'Create your listing first' });
      }
      const providerId = own.rows[0].id;

      await client.query('BEGIN');
      await client.query(
        `UPDATE providers
            SET name = $1, type = $2, phone = $3, description = $4,
                experience_years = $5, area_id = $6
          WHERE id = $7`,
        [d.name, d.type, d.phone, d.description, d.experienceYears, d.areaId, providerId]
      );
      await client.query('DELETE FROM provider_services WHERE provider_id = $1', [
        providerId,
      ]);
      await client.query(
        `INSERT INTO provider_services (provider_id, service_id)
         SELECT $1, UNNEST($2::int[])`,
        [providerId, d.serviceIds]
      );
      await client.query('COMMIT');

      res.json({ listing: await fetchListing(providerId) });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(err);
      res.status(500).json({ error: 'Could not update your listing' });
    } finally {
      client.release();
    }
  });

  return router;
};