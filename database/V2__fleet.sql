insert into roles(name) values ('USER'),('ADMIN');
insert into system_settings(name,content) values ('booking','true');
insert into vehicle_categories(name) values ('Car'),('Bike'),('Scooter'),('SUV'),('Luxury');
insert into vehicles(name,brand,model,category_id,seats,hourly,daily,registration,location,fuel,transmission,description,available) values
('Continental GT','Royal Enfield','650',2,2,120,900,'DEMO-001','Bengaluru Central','Petrol','Manual','Royal Enfield Continental GT 650 - Pick up at the central station. Bring your driving licence.',true),
('Thar','Mahindra','LX',4,4,350,3200,'DEMO-002','Chennai Central','Petrol','Manual','Mahindra Thar LX • Pick up at the central station. Bring your driving licence.',true),
('A6','Audi','45 TFSI',5,5,750,7500,'DEMO-003','Bengaluru Central','Petrol','Automatic','Audi A6 45 TFSI • Pick up at the central station. Bring your driving licence.',true),
('Swift','Suzuki','ZXi',1,5,160,1500,'DEMO-004','Chennai Central','Petrol','Automatic','Suzuki Swift ZXi • Pick up at the central station. Bring your driving licence.',true),
('Vespa','Piaggio','SXL',3,2,80,550,'DEMO-005','Bengaluru Central','Petrol','Automatic','Piaggio Vespa SXL • Pick up at the central station. Bring your driving licence.',true),
('City','Honda','ZX',1,5,220,1900,'DEMO-006','Chennai Central','Petrol','Automatic','Honda City ZX • Pick up at the central station. Bring your driving licence.',true);
