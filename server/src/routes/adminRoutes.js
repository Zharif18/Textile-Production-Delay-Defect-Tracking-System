const express = require('express');
const { listUsers, createUser, updateUser } = require('../controllers/adminController');
const { auth } = require('../middleware/auth');
const { allowRoles } = require('../middleware/roles');
const { validate } = require('../middleware/validate');
const { adminCreateUserSchema, adminUpdateUserSchema } = require('../validators/authValidator');

const router = express.Router();

router.use(auth, allowRoles('admin'));

router.get('/users', listUsers);
router.post('/users', validate(adminCreateUserSchema), createUser);
router.patch('/users/:id', validate(adminUpdateUserSchema), updateUser);

module.exports = router;
