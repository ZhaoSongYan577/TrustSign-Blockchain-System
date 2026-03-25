/**
 * TrustSign 合同路由
 *
 * 阶段十新增：
 * - POST /api/contracts/:contractId/reject
 *   用于定向签署人执行拒签/退回
 */

const express = require('express');

const contractController = require('../controllers/contract.controller');
const { authenticateRequest } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post(
  '/:contractId/integrity/verify',
  contractController.verifyContractIntegrity
);

router.use(authenticateRequest);

router.get('/', contractController.listContracts);
router.post('/', contractController.createContract);
router.get('/:contractId', contractController.getContractById);
router.get('/:contractId/certificate', contractController.downloadContractCertificate);
router.post('/:contractId/submit', contractController.submitContractForSign);
router.post('/:contractId/sign', contractController.signContract);
router.post('/:contractId/reject', contractController.rejectContract);
router.post('/:contractId/on-chain', contractController.anchorContractOnChain);
router.post('/:contractId/revoke', contractController.revokeContract);
router.post('/:contractId/terminate', contractController.terminateContract);
router.post('/:contractId/fulfill', contractController.fulfillContract);

module.exports = router;
