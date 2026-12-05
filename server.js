
const app = require('./app');
const connectDB = require('./db');
const port = Number(process.env.PORT) || 3000;

connectDB()
	.then(() => {
		app.listen(port, () => {
			console.log(`Server running at http://localhost:${port}/resiflow`);
		});
	})
	.catch((err) => {
		console.error('Failed to connect to MongoDB:', err);
		process.exit(1);
	});
