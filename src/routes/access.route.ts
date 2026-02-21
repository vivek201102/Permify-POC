import { Router } from "express";
import { authMiddleware } from "../middleware/permission.middleware";
import { lookupEntity, subjectFiltering } from "../services/permify.service";
import { query } from "../config/database";

const router = Router();
router.use(authMiddleware);

router.get('/:entityType', async (req, res) => {
    const currentUser = req.userId;
    if (!currentUser) {
        return res.json({ success: false, message: 'Permission denied!' });
    }
    const entityType = req.params.entityType;
    const subjectIds = await lookupEntity(entityType, 'view', currentUser);
    console.log(subjectIds.map((id) => `'${id}'`).join(','));

    const sql = "select name from folders where id in (" + subjectIds.map((id) => `'${id}'`).join(',') + ")";
    const folders = await query(sql);
    return res.json({ success: true, data: folders });
})

router.get('/:entityType/:id', async (req, res) => {
    const currentUser = req.userId;
    const entityType = req.params.entityType;
    const entityId = req.params.id;
    const subjectIds = await subjectFiltering(entityType, entityId, 'view');
    return res.json({ success: true, data: subjectIds });
})



export default router;