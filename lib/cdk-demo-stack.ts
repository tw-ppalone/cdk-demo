import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from "aws-cdk-lib/aws-ec2";

export class CdkDemoStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Create a Virtual Private Cloud
    const vpc = new ec2.Vpc(this, "HackVPC", {
      vpcName: "hack-vpc",
      maxAzs: 1,
      natGateways: 0,
      subnetConfiguration: [
        {
          name: "public-subnet",
          subnetType: ec2.SubnetType.PUBLIC // public subnet
        }
      ]
    })

    // Create SecurityGroup
    const sg = new ec2.SecurityGroup(this, "HackSecurityGroup", {
      vpc: vpc,
      securityGroupName: "hack-sg",
      description: "Allow SSH and HTTP traffic",
      allowAllOutbound: true
    })

    // add rules to security group
    sg.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(22),
      "allow SSH traffic from anywhere"
    )

    sg.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(80),
      "allow http traffic"
    )

    const userData = ec2.UserData.forLinux();
    userData.addCommands(
      "apt update -y",
      "apt install -y debian-keyring debian-archive-keyring apt-transport-https",
      "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg",
      "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list",
      "apt update -y",
      "apt install caddy -y",
      `echo -e ":80 {\n\trespond \"Hello from $(hostname)\"\n}" > /etc/caddy/Caddyfile`,
      "systemctl enable --now caddy",
      "caddy reload --config /etc/caddy/Caddyfile",
    )

    // Create ec2 instance
    const instance = new ec2.Instance(this, "HackInstance", {
      instanceName: "hack-instance",
      vpc: vpc,
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T3,
        ec2.InstanceSize.MICRO,
      ),
      machineImage: ec2.MachineImage.genericLinux({
        "ap-south-1": "ami-02d26659fd82cf299" // Ubuntu 24.04
      }),
      securityGroup: sg,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PUBLIC,
      },
      associatePublicIpAddress: true,
      userData: userData,
    })

    new cdk.CfnOutput(this, 'HackInstancePublicIp', {
      value: instance.instancePublicIp,
      description: 'The public IP address of the EC2 instance',
    });
  }
}
