# ElasticMQ with the queue config baked in, for hosts that can't mount a file (Railway).
# docker compose doesn't use this: it mounts elasticmq.conf directly.
FROM softwaremill/elasticmq-native:1.6.14
COPY elasticmq.conf /opt/elasticmq.conf
