"use strict";
const cors = require('cors');
const { QueryTypes } = require('sequelize');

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
        "r.rate AS rate, r.newRate AS newRate, r.status AS status " +
        "FROM animeReview r " +
        "INNER JOIN anime a ON a.tid = r.tid " +
        "ORDER BY r.tid ASC",
        { type: QueryTypes.SELECT }
      );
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
