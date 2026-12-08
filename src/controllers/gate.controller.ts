// ngatur buka-tutup gerbang + lempar notif realtime ke socket
import { Response } from 'express';
import { GateModel } from '../models/gate.model';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { io } from '../index';

// get /api/gates — semua gate
export const getGates = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const gates = await GateModel.findAll();
    res.json({ status: 'success', data: gates });
};

// get /api/gates/:id — detail satu gate
export const getGateById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const id = parseInt(req.params['id'] as string);
    const gate = await GateModel.findByIdWithLogs(id);

    if (!gate) {
        res.status(404).json({ status: 'error', message: 'Gate tidak ditemukan.' });
        return;
    }

    res.json({ status: 'success', data: gate });
};

// post /api/gates — buat gate baru (admin)
export const createGate = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { name, location, status } = req.body;
    const gate = await GateModel.create({ name, location, status });
    res.status(201).json({ status: 'success', message: 'Gate berhasil dibuat.', data: gate });
};

// put /api/gates/:id — update gate (admin)
export const updateGate = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const id = parseInt(req.params['id'] as string);
    const { name, location, status } = req.body;

    const existing = await GateModel.findById(id);
    if (!existing) {
        res.status(404).json({ status: 'error', message: 'Gate tidak ditemukan.' });
        return;
    }

    const gate = await GateModel.update(id, {
        ...(name && { name }),
        ...(location && { location }),
        ...(status && { status }),
    });

    res.json({ status: 'success', message: 'Gate berhasil diupdate.', data: gate });
};

// delete /api/gates/:id — hapus gate (admin)
export const deleteGate = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const id = parseInt(req.params['id'] as string);

    const existing = await GateModel.findById(id);
    if (!existing) {
        res.status(404).json({ status: 'error', message: 'Gate tidak ditemukan.' });
        return;
    }

    await GateModel.delete(id);
    res.json({ status: 'success', message: 'Gate berhasil dihapus.' });
};

// post /api/gates/:id/action — buka/tutup gerbang (admin/guard)
export const gateAction = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const gateId = parseInt(req.params['id'] as string);
    const { action } = req.body;
    const userId = req.user!.id;

    const gate = await GateModel.findById(gateId);
    if (!gate) {
        res.status(404).json({ status: 'error', message: 'Gate tidak ditemukan.' });
        return;
    }

    let newStatus: 'OPEN' | 'CLOSED' | 'MAINTENANCE' = gate.status;
    if (action === 'OPEN') newStatus = 'OPEN';
    else if (action === 'CLOSE') newStatus = 'CLOSED';

    const [updatedGate, log] = await GateModel.updateStatusAndLog(gateId, userId, newStatus, action);

    res.json({
        status: 'success',
        message: `Gate berhasil di-${action.toLowerCase()}.`,
        data: { gate: updatedGate, log },
    });

    io.emit('gate:updated', {
        gate: updatedGate,
        log,
    });
};
