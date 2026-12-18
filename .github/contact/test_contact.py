"""Run directly with Python 3. Uses stub AWS clients and no network access."""
import json,sys,os,textwrap
from unittest.mock import MagicMock
from pathlib import Path

if __name__ == "__main__":
    code=textwrap.dedent(Path(__file__).with_name('contact.yml').read_text().split('ZipFile: |\n')[1].split('  Api:\n')[0])
    clients={t:MagicMock() for t in ('sns','dynamodb')}
    sys.modules['boto3']=MagicMock()
    sys.modules['boto3'].client.side_effect=lambda client,config:clients[client]
    for m in ('botocore','botocore.config','botocore.exceptions'):sys.modules[m]=MagicMock()
    class TestError(Exception):response={'Error':{'Code':'ConditionalCheckFailedException'}}
    sys.modules['botocore.exceptions'].ClientError=TestError
    os.environ.update(TOPIC='fixed-mailbox',TABLE='counter')
    env={}
    exec(code,env)
    sns,db=clients.values()
    payload=dict(name='Sample Sender',email='nobody@example.com',message='A test message for the mock service',website='')
    def call(method='POST',mock_status='1',origin='https://thejameskang.com',ctype='application/json',**fields):
        sns.get_topic_attributes.return_value={'Attributes':{'SubscriptionsConfirmed':mock_status}}
        obj=dict(payload,**fields)
        response=env['handler'](dict(requestContext={'http':{'method':method,'sourceIp':'192.0.2.10'}},headers={'origin':origin,'content-type':ctype},body=json.dumps(obj)),None)
        assert json.loads(response['body'])=={'ok':response['statusCode'] in (200,202)}
        return response['statusCode']
    assert call('GET','0')==call('POST','0')==call('POST','2')==503
    assert call('GET')==200 and call('GET',origin='https://example.org')==403
    assert call('PATCH')==405 and call(ctype='text/plain')==415
    for changes in [dict(name=''),dict(email='test'),dict(website='spam'),dict(email='test@example.org\r\nhack'),dict(message='123'),dict(message='x'*2001),dict(destination='a@b.com'),dict(name=[])]:assert call(**changes)==400
    assert not sns.publish.called and not db.update_item.called
    assert call()==202 and db.update_item.call_count==2 and sns.publish.call_count==1
    assert sns.publish.call_args.kwargs['TopicArn']=='fixed-mailbox'
    assert payload['email'] in sns.publish.call_args.kwargs['Message']
    assert not any(x in str(db.update_item.call_args_list) for x in ['192.0.2.10',payload['name'],payload['email'],payload['message']])
    db.update_item.side_effect=TestError()
    assert call()==429 and sns.publish.call_count==1
    print('Mock AWS tests passed for validation, availability, private forwarding, throttling and minimal storage')
