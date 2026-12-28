const WITHDRAWAL_WINDOW_MS = 24 * 60 * 60 * 1000;

function getWithdrawalInfo(tuition, now = new Date()) {
  const createdAt = tuition.createdAt == null ? NaN : new Date(tuition.createdAt).getTime();
  const currentTime = new Date(now).getTime();
  const withdrawalDeadline = Number.isFinite(createdAt) ? new Date(createdAt + WITHDRAWAL_WINDOW_MS) : null;
  const canWithdraw = withdrawalDeadline !== null && createdAt <= currentTime
    && currentTime < withdrawalDeadline.getTime()
    && ['pending_review', 'open'].includes(tuition.status) && tuition.selectedTutor == null;
  return { withdrawalDeadline, canWithdraw };
}

// Response metadata is calculated from original creation time; it is never stored as a new window.
function parentTuition(tuition) {
  const result = tuition.toObject ? tuition.toObject() : { ...tuition };
  delete result.__v;
  result.withdrawalDeadline = getWithdrawalInfo(result).withdrawalDeadline;
  return result;
}

module.exports = { WITHDRAWAL_WINDOW_MS, getWithdrawalInfo, parentTuition };
