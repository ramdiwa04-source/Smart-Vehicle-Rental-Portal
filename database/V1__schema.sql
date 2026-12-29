create table roles (
  id bigint primary key auto_increment,
  name varchar(20) not null unique,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table users (
  id bigint primary key auto_increment,
  name varchar(100) not null,
  email varchar(180) not null unique,
  password varchar(100) not null,
  role_id bigint not null,
  enabled boolean not null default true,
  version int not null default 0,
  reset_hash varchar(64) unique,
  expires datetime,
  foreign key(role_id) references roles(id),
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table vehicle_categories (
  id bigint primary key auto_increment,
  name varchar(80) not null unique,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table vehicles (
  id bigint primary key auto_increment,
  name varchar(120) not null,
  brand varchar(100) not null,
  model varchar(100) not null,
  registration varchar(30) not null unique,
  category_id bigint not null,
  fuel varchar(40) not null,
  transmission varchar(40) not null,
  seats int not null check(seats>0),
  hourly decimal(10,2) not null check(hourly>0),
  daily decimal(10,2) not null check(daily>0),
  location varchar(100) not null,
  description text not null,
  available boolean not null,
  index(location,daily),
  foreign key(category_id) references vehicle_categories(id),
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table vehicle_images (
  id bigint primary key auto_increment,
  vehicle_id bigint not null,
  foreign key(vehicle_id) references vehicles(id) on delete cascade,
  url varchar(1500) not null,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table bookings (
  id bigint primary key auto_increment,
  user_id bigint not null,
  foreign key(user_id) references users(id),
  vehicle_id bigint not null,
  foreign key(vehicle_id) references vehicles(id),
  pickup datetime not null,
  dropoff datetime not null,
  location varchar(100) not null,
  amount decimal(14,2) not null,
  status varchar(24) not null,
  check(dropoff>pickup),
  index(vehicle_id,pickup,dropoff),
  index(user_id,status),
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table payments (
  id bigint primary key auto_increment,
  booking_id bigint not null,
  foreign key(booking_id) references bookings(id),
  unique(booking_id),
  method varchar(20) not null,
  status varchar(30) not null,
  order_id varchar(100) unique,
  transaction_id varchar(100) unique,
  paid_at datetime,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table refunds (
  id bigint primary key auto_increment,
  payment_id bigint not null,
  foreign key(payment_id) references payments(id),
  unique(payment_id),
  reference_id varchar(100) unique,
  status varchar(30) not null,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table reviews (
  id bigint primary key auto_increment,
  user_id bigint not null,
  foreign key(user_id) references users(id),
  vehicle_id bigint not null,
  foreign key(vehicle_id) references vehicles(id) on delete cascade,
  rating int not null check(rating between 1 and 5),
  message text not null,
  unique(user_id,vehicle_id),
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table wishlists (
  id bigint primary key auto_increment,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  vehicle_id bigint not null,
  foreign key(vehicle_id) references vehicles(id) on delete cascade,
  unique(user_id,vehicle_id),
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table notifications (
  id bigint primary key auto_increment,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  message text not null,
  seen boolean default false,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table support_tickets (
  id bigint primary key auto_increment,
  user_id bigint,
  email varchar(180) not null,
  message text not null,
  reply text,
  foreign key(user_id) references users(id),
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table system_settings (
  id bigint primary key auto_increment,
  name varchar(80) not null unique,
  content text not null,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;

create table search_history (
  id bigint primary key auto_increment,
  user_id bigint not null,
  foreign key(user_id) references users(id) on delete cascade,
  query varchar(200) not null,
  created_at timestamp default current_timestamp,
  updated_at timestamp default current_timestamp on update current_timestamp
) engine=InnoDB;
