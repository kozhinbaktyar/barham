// Sends a push notification to the customer when the seller changes an order's status.
const functions = require("firebase-functions/v1");
const { initializeApp } = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();

const TEXT = {
  ready: "داواکارییەکەت ئامادەیە",
  onway: "داواکارییەکەت بەڕێکەوت",
  done: "داواکارییەکەت گەیشت. نۆشی گیانت بێت!",
  cancelled: "داواکارییەکەت هەڵوەشێندرایەوە",
};

exports.orderStatus = functions
  .region("asia-southeast1")
  .database.instance("barhemball-default-rtdb")
  .ref("/orders/{id}/status")
  .onUpdate(async (change) => {
    const body = TEXT[change.after.val()];
    if (!body) return;
    const token = (await change.after.ref.parent.child("token").get()).val();
    if (!token) return;
    await getMessaging().send({
      token,
      notification: { title: "بەرهەمی باڵ", body },
      android: { priority: "high" },
    });
  });
