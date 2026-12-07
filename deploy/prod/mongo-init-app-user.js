// İlk başlanğıcda (boş volume) bir dəfə işləyir: tətbiq üçün yalnız öz bazasında hüquqlu istifadəçi (E20-T06).
// readWrite + dbAdmin: sənədlər, tranzaksiyalar və partial indekslərin yaradılması. Root yalnız backup və əməliyyat üçündür.
const dbName = process.env.MONGO_APP_DATABASE || 'qonaqet';
const user = process.env.MONGO_APP_USER;
const pwd = process.env.MONGO_APP_PASSWORD;
if (!user || !pwd) {
  throw new Error('MONGO_APP_USER və MONGO_APP_PASSWORD infra.env-də verilməlidir');
}
db.getSiblingDB(dbName).createUser({
  user,
  pwd,
  roles: [
    { role: 'readWrite', db: dbName },
    { role: 'dbAdmin', db: dbName },
  ],
});
