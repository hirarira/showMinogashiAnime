"use strict";
const cors = require('cors');
const { QueryTypes } = require('sequelize');
const { toThumbnailUrl } = require('./getReview');

// 新評価（newRate）の一覧を返す読み取り専用エンドポイント
// 既存の Sequelize モデル定義には newRate を含めていないため、レスポンス形式を
// 既存エンドポイントから切り離し、生SQLで animeReview と anime を JOIN して取得する
exports.getNewRateList = (router, animeModel) => {
  router.get("/getNewRateList", cors(), async (req, res)=>{
    res.header('Content-Type', 'application/json');
    try {
      const sequelize = animeModel.review.model.sequelize;
      const rows = await sequelize.query(
        "SELECT r.tid AS tid, a.title AS title, r.watchDate AS watchDate, " +
        "r.rate AS rate, r.newRate AS newRate, r.status AS status, " +
        "r.comment AS comment, a.publicURL AS publicURL, a.thumbnail AS thumbnail " +
        "FROM animeReview r " +
        "INNER JOIN anime a ON a.tid = r.tid " +
        "ORDER BY r.tid ASC",
        { type: QueryTypes.SELECT }
      );
      // サムネイルはDBにファイル名だけを持つので、現行エンドポイント（getReview.js）と
      // 同じ変換で配信URLを組み立てる（ファイル名が無い行は null のまま）
      rows.forEach((row)=>{
        row.thumbnail = toThumbnailUrl(row.thumbnail);
      });
      res.send({
        status: 'ok',
        body: rows
      });
    } catch(e) {
      console.error(e);
      res.status(500);
      res.send({
        status: 'ng',
        body: 'getNewRateList failed'
      });
    }
  });
}

// 新評価（newRate）を1件更新する書き込みエンドポイント
// 認証は api.js 側で既存の書き込み系と同じ requireWriteAuth を付ける
// （Google ID トークン／セッショントークンの Bearer、または nginx Basic 認証の印ヘッダー）。
// 更新するのは animeReview.newRate カラムだけで、rate など他のカラムには一切触らない。
// POST /setNewRate {tid, newRate}
// newRate は -1（評価不能）/ 0（未評価）/ 1〜100 の整数のみ許可する。
exports.setNewRate = (router, animeModel) => {
  router.post("/setNewRate", async (req, res)=>{
    res.header('Content-Type', 'application/json');
    try {
      const body = req.body || {};
      if (body.tid == null || body.newRate == null) {
        res.status(400);
        res.send({ status: 'ng', body: 'invalid params' });
        return;
      }
      const tid = Number(body.tid);
      const newRate = Number(body.newRate);
      if (!Number.isInteger(tid) || tid <= 0) {
        res.status(400);
        res.send({ status: 'ng', body: 'invalid tid' });
        return;
      }
      if (!Number.isInteger(newRate) || newRate < -1 || newRate > 100) {
        res.status(400);
        res.send({ status: 'ng', body: 'invalid newRate' });
        return;
      }
      const sequelize = animeModel.review.model.sequelize;
      const exists = await sequelize.query(
        "SELECT tid FROM animeReview WHERE tid = ?",
        { replacements: [tid], type: QueryTypes.SELECT }
      );
      if (exists.length === 0) {
        res.status(404);
        res.send({ status: 'ng', body: 'animeReview not found' });
        return;
      }
      await sequelize.query(
        "UPDATE animeReview SET newRate = ? WHERE tid = ?",
        { replacements: [newRate, tid], type: QueryTypes.UPDATE }
      );
      res.send({
        status: 'ok',
        body: { tid: tid, newRate: newRate }
      });
    } catch(e) {
      console.error(e);
      res.status(500);
      res.send({
        status: 'ng',
        body: 'setNewRate failed'
      });
    }
  });
}
